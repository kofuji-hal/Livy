"""School prototype: local account sessions and simulated settlement only."""
from datetime import datetime, timedelta, timezone
import hmac
import os
from pathlib import Path
import re
import secrets
from threading import Event, Thread
from urllib.parse import urlencode

from flask import Flask, abort, jsonify, redirect, render_template, request, session, url_for
import pymysql
from werkzeug.security import check_password_hash, generate_password_hash

from .core import ApiError, Store, require
ROOT=Path(__file__).resolve().parent.parent
READY_PUBLIC={'/api/requests','/api/categories'}


def create_app(config=None):
    app=Flask(__name__,template_folder=str(ROOT/'front/templates'),static_folder=str(ROOT/'front/static'))
    app.config.from_mapping(
        SECRET_KEY=os.environ.get('LIVY_SECRET_KEY') or secrets.token_hex(32),
        MYSQL_CONFIG={
            'host':os.environ.get('LIVY_MYSQL_HOST','127.0.0.1'),
            'port':int(os.environ.get('LIVY_MYSQL_PORT','3306')),
            'user':os.environ.get('LIVY_MYSQL_USER','livy'),
            'password':os.environ.get('LIVY_MYSQL_PASSWORD',''),
            'database':os.environ.get('LIVY_MYSQL_DATABASE','livy'),
            'charset':'utf8mb4',
            'connect_timeout':5,
        },
        MAX_CONTENT_LENGTH=16*1024, MAX_FORM_PARTS=30, SESSION_COOKIE_HTTPONLY=True,
        SESSION_COOKIE_SAMESITE='Lax', PERMANENT_SESSION_LIFETIME=timedelta(hours=2),
        TRUSTED_HOSTS=['localhost','127.0.0.1'], AUCTION_WORKER=False,
    )
    if config:
        app.config.update(config)
    store=Store(app.config['MYSQL_CONFIG'])
    app.extensions['livy_store']=store
    dummy_hash=generate_password_hash(secrets.token_hex(32))

    def csrf():
        if 'csrf' not in session:
            session['csrf']=secrets.token_urlsafe(32)
        return session['csrf']

    local_tz=timezone(timedelta(hours=9))
    def display_deadline(raw):
        return datetime.fromisoformat(raw).astimezone(local_tz).strftime("%Y-%m-%d %H:%M")
    app.jinja_env.globals.update(csrf=csrf,display_deadline=display_deadline)

    def actor():
        return session.get('uid')

    def actor_role():
        if actor() is None:
            return None
        with store.db() as db:
            row=db.execute('SELECT role FROM users WHERE id=?',(actor(),)).fetchone()
        return row['role'] if row else None

    @app.context_processor
    def current_user():
        return {'current_user_role':actor_role()}

    @app.before_request
    def protect_writes():
        if request.method not in {'GET','HEAD','OPTIONS'}:
            if request.endpoint in {'post_form','edit_form'} or (
                request.endpoint=='api' and re.fullmatch(r'/api/requests(?:/[1-9][0-9]{0,9})?',request.path)
                and request.method in {'POST','PATCH'}
            ):
                request.max_content_length=2*1024*1024
                request.max_form_memory_size=2*1024*1024
            got = request.headers.get('X-CSRF-Token') or request.form.get('_csrf','')
            expected=session.get('csrf','')
            require(bool(expected) and got.isascii() and hmac.compare_digest(got,expected),403,
                    '画面を開き直してから実行してください')

    @app.after_request
    def response_headers(res):
        res.headers['X-Content-Type-Options']='nosniff'
        res.headers['X-Frame-Options']='DENY'
        res.headers['Referrer-Policy']='same-origin'
        if request.endpoint != 'static':
            res.headers['Cache-Control']='no-store'
        return res

    @app.errorhandler(ApiError)
    def handle_error(err):
        if request.path.startswith('/api/'):
            return jsonify(error=err.message),err.status
        return render_template('livy_workflow.html', mode='error', message=err.message),err.status

    def login_required():
        require(actor() is not None,401,'ログインしてください')

    def from_query():
        return {k:items for k,items in request.args.lists()}

    def create_or_edit_fields():
        try:
            budget=int(request.form.get('budget',''))
            raw_category=request.form.get('category_id','')
            category=int(raw_category) if raw_category else None
            dt=datetime.fromisoformat(request.form.get('deadline',''))
            raw_auction=request.form.get('auction_deadline','')
            close=datetime.fromisoformat(raw_auction) if raw_auction else None
            if dt.tzinfo is not None or (close and close.tzinfo is not None):
                raise ValueError()
        except ValueError:
            raise ApiError(400,'予算・カテゴリ・納期の入力を確認してください') from None
        return {'title':request.form.get('title'),'tag':request.form.get('tag',''),
                'detail':request.form.get('detail'),'budget':budget,
                'deadline':dt.isoformat()+'+09:00','category_id':category,
                **({'auction_deadline':close.isoformat()+'+09:00'} if close else {})}

    @app.get('/')
    def index():
        return render_template('index.html')

    @app.route('/signup',methods=['GET','POST'])
    @app.route('/login',methods=['GET','POST'])
    def account():
        signup=request.path=='/signup'
        mode='signup' if signup else 'login'
        next_page=request.args.get('next') if request.method=='GET' else request.form.get('next')
        next_page='/post' if not signup and next_page=='/post' else None
        if request.method=='GET':
            return render_template('livy_workflow.html',mode=mode,next_page=next_page,
                                   login_message='投稿するにはログインしてください' if next_page else None)
        email=request.form.get('email','').strip().lower()
        password=request.form.get('password','')
        require(len(email)<=254 and bool(re.fullmatch(r'[^\s@]+@[^\s@]+\.[^\s@]+',email))
                and 1<=len(password)<=128,400,'メールアドレスとパスワードを確認してください')
        if signup:
            role=request.form.get('role')
            require(role in {'01','02'} and len(password)>=12 and request.form.get('agree')=='yes',400,
                    '種別・12文字以上のパスワード・規約への同意を確認してください')
            digest=generate_password_hash(password)
            try:
                with store.db(write=True) as db:
                    uid=db.execute('INSERT INTO users(email,password_hash,role) VALUES(?,?,?)',
                                   (email,digest,role)).lastrowid
            except pymysql.IntegrityError:
                raise ApiError(409,'アカウントを作成できません。既存の方はログインしてください') from None
        else:
            with store.db() as db:
                row=db.execute('SELECT id,password_hash,role FROM users WHERE email=?',(email,)).fetchone()
            valid=check_password_hash(row['password_hash'] if row else dummy_hash,password)
            require(row is not None and valid,401,'メールアドレスまたはパスワードが違います')
            uid=row['id']
            role=row['role']
        session.clear()
        session['uid']=uid
        session.permanent=True
        return redirect(url_for('post_form') if next_page and role=='01' else url_for('search'),303)

    @app.post('/logout')
    def logout():
        session.clear()
        return redirect(url_for('search'),303)

    @app.get('/terms')
    def terms():
        return render_template('terms.html')

    @app.get('/search')
    def search():
        q=from_query()
        for key in ('category_id','min_budget','max_budget'):
            if q.get(key)==['']:
                q.pop(key)
        if 'keyword' in q:
            require('q' not in q,400,'検索語は一つだけ指定してください')
            q['q']=q.pop('keyword')
        _, results=store.run(actor(),'GET','/api/requests',q,{})
        _, cats=store.run(actor(),'GET','/api/categories',{}, {})
        def page_link(page):
            params={**q,'page':[str(page)]}
            return url_for('search')+'?'+urlencode(params,doseq=True)
        return render_template('livy_workflow.html', mode='search', items=results['items'], categories=cats,
            filters={k:v[0] for k,v in q.items()}, prev_url=page_link(results['page']-1) if results['page']>1 else None,
            next_url=page_link(results['page']+1) if results['hasMore'] else None)

    @app.route('/post',methods=['GET','POST'])
    def post_form():
        if request.method=='GET' and actor() is None:
            return redirect(url_for('account',next='/post'),303)
        login_required()
        if request.method=='POST':
            _, out=store.run(actor(),'POST','/api/requests',{},create_or_edit_fields())
            return redirect(url_for('request_detail',rid=out['id']),303)
        with store.db() as db:
            role=store.one(db,'SELECT role FROM users WHERE id=?',actor())['role']
        require(role=='01',403,'生徒のみ投稿できます')
        return form_page()

    def form_page(item=None):
        _, cats=store.run(actor(),'GET','/api/categories',{}, {})
        return render_template('livy_workflow.html',mode='post',categories=cats,item=item)

    @app.route('/requests/<int:rid>/edit',methods=['GET','POST'])
    def edit_form(rid):
        login_required()
        route=f'/api/requests/{rid}'
        _, item=store.run(actor(),'GET',route,{}, {})
        require(item['owner_id']==actor(),403,'依頼者のみ編集できます')
        if request.method=='POST':
            store.run(actor(),'PATCH',route,{},create_or_edit_fields())
            return redirect(url_for('request_detail',rid=rid),303)
        for key in ('deadline','auction_deadline'):
            if item[key]:
                item['local_'+key]=datetime.fromisoformat(item[key]).astimezone(local_tz).strftime('%Y-%m-%dT%H:%M')
        return form_page(item)

    @app.get('/requests/<int:rid>')
    def request_detail(rid):
        _, item=store.run(actor(),'GET',f'/api/requests/{rid}',{}, {})
        bids=[]
        role=None
        if actor():
            _, bids=store.run(actor(),'GET',f'/api/requests/{rid}/bids',{}, {})
            with store.db() as db:
                role=store.one(db,'SELECT role FROM users WHERE id=?',actor())['role']
        auction=store.auction_view(rid,actor()) if item['auction_deadline'] else None
        return render_template('livy_workflow.html',mode='detail',item=item,bids=bids,role=role,auction=auction)

    @app.get('/requests/<int:rid>/auction')
    def auction_status(rid):
        _, item=store.run(actor(),'GET',f'/api/requests/{rid}',{}, {})
        require(item['auction_deadline'] is not None,404,'期限付き入札ではありません')
        return jsonify(store.auction_view(rid,actor()))

    @app.post('/requests/<int:rid>/<any(bids,accept,cancel):action>')
    def request_action(rid,action):
        login_required()
        payload={}
        if action in {'bids','accept'}:
            name='amount' if action=='bids' else 'bid_id'
            try:
                payload[name]=int(request.form.get(name,''))
            except ValueError:
                raise ApiError(400,'番号または金額を確認してください') from None
        _, out=store.run(actor(),'POST',f'/api/requests/{rid}/{action}',{},payload)
        return redirect(url_for('contract_page',cid=out['id']) if action=='accept'
                        else url_for('request_detail',rid=rid),303)

    @app.get('/contracts/<int:cid>')
    def contract_page(cid):
        login_required()
        _, con=store.run(actor(),'GET',f'/api/contracts/{cid}',{}, {})
        return render_template('livy_workflow.html',mode='contract',con=con)

    @app.get('/contracts')
    def contract_list():
        login_required()
        store.settle_due()
        with store.db() as db:
            contracts=[store.contract(db,r['id']) for r in db.execute(
                'SELECT c.id FROM contracts c JOIN requests r ON c.request_id=r.id JOIN bids b ON b.id=c.bid_id WHERE r.owner_id=? OR b.teacher_id=? ORDER BY c.id DESC LIMIT 100',
                (actor(),actor())).fetchall()]
        return render_template('livy_workflow.html',mode='contracts',contracts=contracts)

    @app.post('/contracts/<int:cid>/demo/<any(hold,release,refund):action>')
    def contract_action(cid,action):
        login_required()
        store.run(actor(),'POST',f'/api/contracts/{cid}/demo/{action}',{}, {})
        return redirect(url_for('contract_page',cid=cid),303)

    @app.get('/api/session')
    def session_info():
        return jsonify(user_id=actor(),csrf_token=csrf())

    @app.route('/api/<path:route>',methods=['GET','POST','PATCH'])
    def api(route):
        path='/api/'+route
        if request.method!='GET' or not (path in READY_PUBLIC or re.fullmatch(r'/api/requests/[1-9][0-9]{0,9}',path)):
            login_required()
        data={}
        if request.method!='GET':
            if request.is_json:
                data=request.get_json(silent=True)
                require(isinstance(data,dict),400,'JSONオブジェクトが必要です')
            else:
                require(not request.content_length,415,'JSONで送信してください')
        code,result=store.run(actor(),request.method,path,from_query(),data)
        return jsonify(result),code

    if app.config['AUCTION_WORKER']:
        stop=Event()
        def settle_loop():
            while not stop.wait(1):
                try:
                    store.settle_due()
                except pymysql.MySQLError:
                    app.logger.exception('入札締切の確定処理に失敗しました')
        worker=Thread(target=settle_loop, name='livy-auction', daemon=True)
        worker.start()
        app.extensions['auction_worker']=(stop,worker)
    return app
