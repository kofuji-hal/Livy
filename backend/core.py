"""Livy persistence and business rules. Payment actions are simulated."""
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path
import re

import pymysql
from pymysql.cursors import DictCursor

SCHEMA = Path(__file__).with_name('schema.sql').read_text(encoding='utf-8')
MAX_YEN = 100_000_000

class ApiError(Exception):
    def __init__(self, status, message):
        self.status, self.message = status, message


def require(condition, status, message):
    if not condition:
        raise ApiError(status, message)


def number(x, maximum=2**31-1):
    require(type(x) is int and 1 <= x <= maximum, 400, '整数の範囲が不正です')
    return x


def string(data, key, size, required=True):
    value = data.get(key, '')
    require(isinstance(value, str), 400, f'{key}は文字列で指定してください')
    value = value.strip()
    require((size is None or len(value) <= size) and (not required or value), 400, f'{key}の文字数が不正です')
    return value


def deadline(value, future=True):
    try:
        dt = datetime.fromisoformat(value.replace('Z', '+00:00'))
        require(dt.utcoffset() is not None, 400, '納期にタイムゾーンを指定してください')
        if future:
            require(dt > datetime.now(timezone.utc), 400, '納期は未来にしてください')
        return dt.astimezone(timezone.utc).isoformat()
    except (ValueError, OverflowError):
        raise ApiError(400, '納期が不正です（ISO 8601）') from None


class Database:
    def __init__(self, connection):
        self.connection = connection

    def execute(self, sql, params=()):
        cursor = self.connection.cursor()
        cursor.execute(sql.replace('?', '%s'), params)
        return cursor


class Store:
    def __init__(self, config):
        self.config = dict(config)
        with self.db() as db:
            for statement in SCHEMA.split(';'):
                if statement.strip():
                    db.execute(statement)
        with self.db(write=True) as db:
            column=db.execute('''SELECT 1 FROM information_schema.columns
                                 WHERE table_schema=DATABASE() AND table_name='requests'
                                 AND column_name='auction_deadline' LIMIT 1''').fetchone()
            if not column:
                db.execute('ALTER TABLE requests ADD COLUMN auction_deadline VARCHAR(40) NULL')
            index=db.execute('''SELECT 1 FROM information_schema.statistics
                                WHERE table_schema=DATABASE() AND table_name='requests'
                                AND index_name='request_auction_deadline' LIMIT 1''').fetchone()
            if not index:
                db.execute('CREATE INDEX request_auction_deadline ON requests(status,auction_deadline)')

    @contextmanager
    def db(self, write=False):
        connection = pymysql.connect(**self.config, cursorclass=DictCursor, autocommit=False)
        db = Database(connection)
        try:
            if write:
                connection.begin()
            yield db
            connection.commit()
        except BaseException:
            connection.rollback()
            raise
        finally:
            connection.close()

    @staticmethod
    def one(db, sql, *params):
        row = db.execute(sql, params).fetchone()
        require(row is not None, 404, '対象が見つかりません')
        return dict(row)

    def settle_due(self):
        now=datetime.now(timezone.utc).isoformat()
        with self.db() as db:
            if not db.execute("SELECT 1 FROM requests WHERE status='01' AND auction_deadline<=? LIMIT 1",
                              (now,)).fetchone():
                return
        with self.db(write=True) as db:
            due=db.execute("SELECT id FROM requests WHERE status='01' AND auction_deadline<=? FOR UPDATE", (now,)).fetchall()
            for row in due:
                rid=row['id']
                pick=db.execute("SELECT * FROM bids WHERE request_id=? AND state='01' ORDER BY amount,id LIMIT 1",
                                (rid,)).fetchone()
                if pick:
                    self.award(db,rid,pick)
                else:
                    db.execute("UPDATE requests SET status='05' WHERE id=?", (rid,))

    @staticmethod
    def award(db,rid,picked):
        bid=picked['id']
        cid=db.execute('INSERT INTO contracts(request_id,bid_id) VALUES(?,?)',(rid,bid)).lastrowid
        db.execute('INSERT INTO settlements(contract_id,amount) VALUES(?,?)',(cid,picked['amount']))
        db.execute("UPDATE bids SET state=CASE WHEN id=? THEN '02' ELSE '03' END WHERE request_id=? AND state='01'",(bid,rid))
        db.execute("UPDATE requests SET status='02' WHERE id=?",(rid,))
        return cid

    def run(self, actor, method, path, query, data):
        if path.startswith(('/api/requests','/api/contracts')):
            self.settle_due()
        with self.db(method != 'GET') as db:
            role = self.one(db, 'SELECT role FROM users WHERE id=?', actor)['role'] if actor is not None else None
            if path == '/api/categories' and method == 'GET':
                return 200, [dict(r) for r in db.execute('SELECT * FROM category ORDER BY id')]
            if path == '/api/requests':
                if method == 'POST':
                    require(role == '01', 403, '生徒のみ投稿できます')
                    require(data.keys() <= {'title','tag','detail','budget','deadline','category_id','auction_deadline'},400,'未定義の項目があります')
                    fields = self.request_fields(db, data)
                    cur = db.execute('INSERT INTO requests(owner_id,title,tag,detail,budget,deadline,category_id,auction_deadline) VALUES(?,?,?,?,?,?,?,?)',
                                     (actor, *fields))
                    return 201, self.one(db, 'SELECT * FROM requests WHERE id=?', cur.lastrowid)
                if method == 'GET':
                    return 200, self.search(db, actor, query)

            m = re.fullmatch(r'/api/requests/([1-9][0-9]{0,9})(?:/(bids|accept|cancel))?', path)
            if m:
                rid = number(int(m[1]))
                lock=' FOR UPDATE' if method != 'GET' else ''
                req = self.one(db, 'SELECT * FROM requests WHERE id=?'+lock, rid)
                owner = req['owner_id'] == actor
                action = m[2]
                if action is None and method == 'GET':
                    require(req['status'] == '01' or owner or db.execute(
                        'SELECT 1 FROM bids WHERE request_id=? AND teacher_id=? AND (state=? OR ? IS NOT NULL)',
                        (rid,actor,'02',req['auction_deadline'])).fetchone(), 404, '対象が見つかりません')
                    return 200, req
                if action is None and method == 'PATCH':
                    require(owner, 403, '依頼者のみ編集できます')
                    require(not req['auction_deadline'] or req['auction_deadline'] > datetime.now(timezone.utc).isoformat(),
                            409,'入札が終了しています')
                    require(req['status'] == '01', 409, '募集済みの状態を変更できません')
                    require(not db.execute("SELECT 1 FROM bids WHERE request_id=? AND state='01'", (rid,)).fetchone(),
                            409, '入札がある依頼は編集できません')
                    require(data.keys() <= {'title','tag','detail','budget','deadline','category_id','auction_deadline'},400,'未定義の項目があります')
                    fields = self.request_fields(db, {**req, **data})
                    db.execute('UPDATE requests SET title=?,tag=?,detail=?,budget=?,deadline=?,category_id=?,auction_deadline=? WHERE id=?',
                               (*fields,rid))
                    return 200, self.one(db, 'SELECT * FROM requests WHERE id=?',rid)
                if action == 'cancel' and method == 'POST':
                    require(owner, 403, '依頼者のみ取り消せます')
                    if req['status'] != '05':
                        require(req['status']=='01',409,'契約済みの依頼は契約側で確認してください')
                        require(not req['auction_deadline'] or req['auction_deadline'] > datetime.now(timezone.utc).isoformat(),
                                409,'入札が終了しています')
                        db.execute("UPDATE requests SET status='05' WHERE id=?", (rid,))
                        db.execute("UPDATE bids SET state='04' WHERE request_id=? AND state='01'", (rid,))
                    return 200, self.one(db, 'SELECT * FROM requests WHERE id=?',rid)
                if action == 'bids' and method == 'GET':
                    if req['auction_deadline'] is not None:
                        rows=db.execute('SELECT id,amount,state FROM bids WHERE request_id=? AND (teacher_id=? OR ?=1) ORDER BY id',
                                        (rid,actor,int(owner)))
                    else:
                        rows=db.execute('SELECT * FROM bids WHERE request_id=? AND (teacher_id=? OR ?=1) ORDER BY id',
                                        (rid,actor,int(owner)))
                    return 200,[dict(x) for x in rows]
                if action == 'bids' and method == 'POST':
                    require(role=='02' and not owner,403,'先生のみ入札できます')
                    require(req['status']=='01',409,'募集が終了しています')
                    require(req['deadline'] > datetime.now(timezone.utc).isoformat(),409,'納期を過ぎています')
                    require(not req['auction_deadline'] or req['auction_deadline'] > datetime.now(timezone.utc).isoformat(),
                            409,'入札が終了しています')
                    amount=number(data.get('amount'), req['budget'])
                    require(not db.execute('SELECT 1 FROM bids WHERE request_id=? AND teacher_id=?',(rid,actor)).fetchone(),
                            409,'すでに入札しています')
                    cur=db.execute('INSERT INTO bids(request_id,teacher_id,amount) VALUES(?,?,?)',(rid,actor,amount))
                    return 201,self.one(db,'SELECT * FROM bids WHERE id=?',cur.lastrowid)
                if action == 'accept' and method == 'POST':
                    require(owner,403,'依頼者のみ採用できます')
                    bid=number(data.get('bid_id'))
                    prior=db.execute('SELECT id,bid_id FROM contracts WHERE request_id=?',(rid,)).fetchone()
                    if prior:
                        require(prior['bid_id']==bid,409,'別の入札を採用済みです')
                        return 200,self.contract(db,prior['id'])
                    require(not req['auction_deadline'],409,'期限付き入札は締切後に自動で落札されます')
                    require(req['status']=='01',409,'募集が終了しています')
                    require(req['deadline'] > datetime.now(timezone.utc).isoformat(),409,'納期を過ぎています')
                    picked=self.one(db,"SELECT * FROM bids WHERE id=? AND request_id=? AND state='01'",bid,rid)
                    cid=self.award(db,rid,picked)
                    return 201,self.contract(db,cid)

            m=re.fullmatch(r'/api/contracts/([1-9][0-9]{0,9})(?:/demo/(hold|release|refund))?',path)
            if m:
                cid=number(int(m[1]))
                con=self.contract(db,cid)
                require(actor in (con['owner_id'],con['teacher_id']),404,'対象が見つかりません')
                if method=='GET' and not m[2]:
                    return 200,con
                if method=='POST' and m[2]:
                    require(actor==con['owner_id'],403,'試験操作は依頼者のみです')
                    require(data == {},400,'金額・カード情報等は入力不要です')
                    state=con['payment_state']
                    transition={'hold':('unpaid','held','03'),'release':('held','released','04'),
                                'refund':('held','refunded','05')}
                    before,after,request_status=transition[m[2]]
                    if m[2]=='refund' and state in {'unpaid','cancelled'}:
                        before,after='unpaid','cancelled'
                    if state != after:
                        require(state==before,409,'この状態から操作できません')
                        db.execute('UPDATE settlements SET state=? WHERE contract_id=?',(after,cid))
                        db.execute('UPDATE requests SET status=? WHERE id=?',(request_status,con['request_id']))
                    return 200,self.contract(db,cid)
            raise ApiError(404,'このAPIはありません')

    def request_fields(self, db, data):
        cat=data.get('category_id')
        if cat is not None:
            self.one(db,'SELECT id FROM category WHERE id=?',number(cat))
        delivery=deadline(string(data,'deadline',40))
        raw=data.get('auction_deadline')
        close=None if raw is None else deadline(string(data,'auction_deadline',40))
        require(close is None or close <= delivery,400,'入札締切は納期以前にしてください')
        return (string(data,'title',20), string(data,'tag',20,False), string(data,'detail',None),
                number(data.get('budget'), MAX_YEN),delivery,cat,close)

    def auction_view(self,rid,actor):
        with self.db() as db:
            item=self.one(db,'SELECT * FROM requests WHERE id=?',rid)
            me=db.execute('SELECT role FROM users WHERE id=?',(actor,)).fetchone()
            owner=actor==item['owner_id']
            bids=db.execute('SELECT id,teacher_id,amount,state FROM bids WHERE request_id=? ORDER BY amount,id',
                            (rid,)).fetchall()
            own=next((b for b in bids if b['teacher_id']==actor),None)
            visible=owner or own is not None or (item['status']=='01' and me and me['role']=='02')
            contract=db.execute('SELECT id FROM contracts WHERE request_id=?',(rid,)).fetchone() if (
                owner or (own and own['state']=='02')) else None
            return {'status':item['status'],'deadline':item['auction_deadline'],
                    'server_time':datetime.now(timezone.utc).isoformat(),'own_state':own['state'] if own else None,
                    'bids':[{'id':b['id'],'amount':b['amount'],'state':b['state'],'own':b['teacher_id']==actor}
                            for b in bids] if visible else [],
                    'contract_id':contract['id'] if contract else None}

    def search(self, db, actor, query):
        allowed={'q','category_id','min_budget','max_budget','status','mine','page','limit'}
        require(query.keys()<=allowed and all(len(x)==1 for x in query.values()),400,'検索条件が不正です')
        q={k:v[0] for k,v in query.items()}
        def get_int(key, default, cap):
            val=q.get(key,str(default))
            require(bool(re.fullmatch(r'[1-9][0-9]{0,9}',val)),400,f'{key}は正の整数で指定してください')
            return number(int(val),cap)
        cond,params=[],[]
        require(q.get('mine','0') in ('0','1'),400,'mineは0または1で指定してください')
        if q.get('mine')=='1':
            require(actor is not None,401,'ログインしてください')
            cond.append('owner_id=?'); params.append(actor)
            if 'status' in q:
                require(q['status'] in ('01','02','03','04','05'),400,'状態コードが不正です')
                cond.append('status=?'); params.append(q['status'])
        else:
            require(q.get('status','01')=='01',400,'他の利用者の依頼は募集中のみ検索できます')
            cond.append("status='01'")
        term=string(q,'q',100,False)
        if term:
            cond.append('(instr(lower(title),lower(?))>0 OR instr(lower(tag),lower(?))>0 OR instr(lower(detail),lower(?))>0)')
            params.extend([term]*3)
        if 'category_id' in q:
            cond.append('category_id=?'); params.append(get_int('category_id',1,2**31-1))
        lo=get_int('min_budget',1,MAX_YEN); hi=get_int('max_budget',MAX_YEN,MAX_YEN)
        require(lo<=hi,400,'予算範囲が不正です')
        cond.append('budget BETWEEN ? AND ?'); params.extend([lo,hi])
        page=get_int('page',1,100_000); limit=get_int('limit',20,100)
        where=' AND '.join(cond)
        rows=db.execute(f'SELECT * FROM requests WHERE {where} ORDER BY id DESC LIMIT ? OFFSET ?',
                        (*params,limit+1,(page-1)*limit)).fetchall()
        return {'items':[dict(x) for x in rows[:limit]],'page':page,'hasMore':len(rows)>limit}

    def contract(self,db,cid):
        out=self.one(db,'''SELECT c.id,c.request_id,c.bid_id,r.owner_id,b.teacher_id,
                   r.status AS request_status,s.amount,s.state AS payment_state
                   FROM contracts c JOIN requests r ON c.request_id=r.id
                   JOIN bids b ON c.bid_id=b.id JOIN settlements s ON c.id=s.contract_id
                   WHERE c.id=?''',cid)
        return {**out,'currency':'JPY','simulated':True}
