from contextlib import closing
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
import os
from time import monotonic, sleep
import unittest
from uuid import uuid4

import pymysql

from backend.web import create_app


class LivyTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.mysql_admin={
            'host':os.environ.get('LIVY_TEST_MYSQL_HOST','127.0.0.1'),
            'port':int(os.environ.get('LIVY_TEST_MYSQL_PORT','3306')),
            'user':os.environ.get('LIVY_TEST_MYSQL_USER','root'),
            'password':os.environ.get('LIVY_TEST_MYSQL_PASSWORD',''),
            'charset':'utf8mb4',
            'connect_timeout':5,
        }
        try:
            connection=pymysql.connect(**cls.mysql_admin)
            connection.close()
        except pymysql.MySQLError as exc:
            raise unittest.SkipTest(
                'MySQLテスト接続が必要です。LIVY_TEST_MYSQL_* を設定してください'
            ) from exc

    def setUp(self):
        self.database='livy_test_'+uuid4().hex
        with closing(pymysql.connect(**self.mysql_admin,autocommit=True)) as connection:
            with connection.cursor() as cursor:
                cursor.execute(f'CREATE DATABASE `{self.database}` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci')
        self.addCleanup(self.drop_database)
        config={**self.mysql_admin,'database':self.database}
        self.app=create_app({'TESTING':True,'MYSQL_CONFIG':config})
        self.store=self.app.extensions['livy_store']
        self.guest=self.app.test_client()

    def drop_database(self):
        with closing(pymysql.connect(**self.mysql_admin,autocommit=True)) as connection:
            with connection.cursor() as cursor:
                cursor.execute(f'DROP DATABASE IF EXISTS `{self.database}`')

    def user(self,email,role):
        client=self.app.test_client()
        csrf=self.token(client)
        response=client.post('/signup',data={'email':email,'password':'fake password 12','role':role,
                                               'agree':'yes','_csrf':csrf})
        self.assertEqual(response.status_code,303)
        return client

    def token(self,client):
        return client.get('/api/session').json['csrf_token']

    def post(self,client,route,data=None):
        return client.post(route,json=data or {},headers={'X-CSRF-Token':self.token(client)})

    def form(self,client,route,data=None):
        return client.post(route,data={**(data or {}),'_csrf':self.token(client)})

    def item(self,buyer,title='Python相談',budget=1200):
        out=self.post(buyer,'/api/requests',{'title':title,'tag':'講座','detail':'基礎を相談したい',
                      'budget':budget,'deadline':'2099-01-01T10:00:00+09:00','category_id':1})
        self.assertEqual(out.status_code,201)
        return out.json['id']

    def test_registration_login_and_session_guards(self):
        buyer=self.user('buyer@example.test','01')
        self.assertEqual(self.guest.get('/api/users').status_code,401)
        self.assertEqual(buyer.get('/api/users').status_code,404)
        self.assertEqual(buyer.post('/logout').status_code,403)
        self.assertEqual(self.guest.get('/api/session').json['user_id'],None)
        self.assertEqual(self.post(self.guest,'/api/requests',{}).status_code,401)
        self.assertEqual(self.form(buyer,'/logout').status_code,303)
        self.assertEqual(self.form(buyer,'/login',{'email':'buyer@example.test','password':'wrong'}).status_code,401)
        self.assertEqual(self.form(buyer,'/login',{'email':'buyer@example.test','password':'fake password 12'}).status_code,303)
        self.assertIsInstance(buyer.get('/api/session').json['user_id'],int)

    def test_home_and_search(self):
        buyer=self.user('buyer@example.test','01')
        rid=self.item(buyer)
        self.item(buyer,'Java実習',2500)
        self.assertIn('/search',self.guest.get('/').get_data(as_text=True))
        self.assertIn(f'/requests/{rid}',self.guest.get('/search?keyword=Python').get_data(as_text=True))
        res=self.guest.get('/api/requests?q=Python&category_id=1&max_budget=1200')
        self.assertEqual([i['id'] for i in res.json['items']],[rid])
        self.assertEqual(self.guest.get('/search?q=Python&category_id=&min_budget=&max_budget=').status_code,200)
        self.assertEqual(self.guest.get('/api/requests?mine=1').status_code,401)
        self.assertEqual(self.guest.get('/api/requests?min_budget=200&max_budget=100').status_code,400)

    def test_navigation_follows_login_and_role(self):
        buyer=self.user('buyer@example.test','01')
        teacher=self.user('teacher@example.test','02')

        guest_home=self.guest.get('/').get_data(as_text=True)
        self.assertIn('href="/search"',guest_home)
        self.assertIn('href="/login?next=/post" class="shippori-mincho-regular">SOS投稿</a>',guest_home)
        self.assertNotIn('href="/contracts"',guest_home)
        self.assertIn('class="postBtn"',guest_home)

        buyer_home=buyer.get('/').get_data(as_text=True)
        self.assertIn('href="/post"',buyer_home)
        self.assertIn('href="/contracts"',buyer_home)
        self.assertNotIn('href="/signup"',buyer_home)
        self.assertIn('class="postBtn"',buyer_home)

        teacher_home=teacher.get('/').get_data(as_text=True)
        self.assertIn('href="/contracts"',teacher_home)
        self.assertNotIn('href="/post"',teacher_home)
        self.assertNotIn('href="/signup"',teacher_home)
        self.assertNotIn('class="postBtn"',teacher_home)

        response=self.guest.get('/post')
        self.assertEqual(response.status_code,303)
        self.assertEqual(response.location,'/login?next=/post')
        login_page=self.guest.get(response.location).get_data(as_text=True)
        self.assertIn('投稿するにはログインしてください',login_page)
        self.assertIn('name="next" value="/post"',login_page)

        self.form(buyer,'/logout')
        logged_in=self.form(buyer,'/login',{'email':'buyer@example.test',
                              'password':'fake password 12','next':'/post'})
        self.assertEqual(logged_in.status_code,303)
        self.assertEqual(logged_in.location,'/post')

    def test_workflow_uses_shared_livy_assets(self):
        page = self.guest.get('/login').get_data(as_text=True)
        self.assertIn('shippori-mincho-regular', page)
        for asset in ('css/common.css', 'css/livy_workflow.css', 'image/Logo01.PNG'):
            url = '/static/' + asset
            self.assertIn(url, page)
            with self.guest.get(url) as response:
                self.assertEqual(response.status_code, 200)

    def test_workflow_with_browser_forms(self):
        buyer=self.user('buyer@example.test','01')
        teacher=self.user('teacher@example.test','02')
        outsider=self.user('outsider@example.test','02')
        self.assertEqual(teacher.get('/post').status_code,403)
        self.assertEqual(buyer.get('/post').status_code,200)
        res=self.form(buyer,'/post',{'title':'Python 相談','tag':'Python','detail':'質問を解決したい',
                       'budget':'1200','deadline':'2099-01-01T12:00','category_id':'1'})
        self.assertEqual(res.status_code,303)
        detail=res.location
        self.assertIn('2099-01-01 12:00',teacher.get(detail).get_data(as_text=True))
        self.assertEqual(self.form(teacher,detail+'/bids',{'amount':'1201'}).status_code,400)
        self.assertEqual(self.form(teacher,detail+'/bids',{'amount':'800'}).status_code,303)
        bids=buyer.get('/api'+detail+'/bids').json
        self.assertEqual(bids[0]['teacher_id'],teacher.get('/api/session').json['user_id'])
        self.assertEqual(outsider.get('/api'+detail+'/bids').json,[])
        self.assertEqual(self.form(teacher,detail+'/accept',{'bid_id':bids[0]['id']}).status_code,403)
        accepted=self.form(buyer,detail+'/accept',{'bid_id':bids[0]['id']})
        self.assertEqual(accepted.status_code,303)
        contract=accepted.location
        self.assertEqual(outsider.get(contract).status_code,404)
        self.assertEqual(teacher.get(contract).status_code,200)
        self.assertIn(contract,buyer.get('/contracts').get_data(as_text=True))
        self.assertEqual(self.form(buyer,contract+'/demo/release').status_code,409)
        self.assertEqual(self.form(buyer,contract+'/demo/hold').status_code,303)
        self.assertEqual(self.form(buyer,contract+'/demo/hold').status_code,303)
        self.assertEqual(self.form(buyer,contract+'/demo/release').status_code,303)
        result=buyer.get('/api'+contract).json
        self.assertEqual((result['payment_state'],result['amount'],result['simulated']),('released',800,True))
        self.assertEqual(self.form(buyer,contract+'/demo/refund').status_code,409)

    def test_edit_and_cancel(self):
        buyer=self.user('buyer@example.test','01')
        rid=self.item(buyer)
        route=f'/requests/{rid}'
        self.assertEqual(buyer.get(route+'/edit').status_code,200)
        self.assertEqual(self.form(buyer,route+'/edit',{'title':'変更','tag':'','detail':'新しい説明',
                                                       'budget':'1500','deadline':'2099-01-01T12:00'}).status_code,303)
        self.assertIn('変更',buyer.get(route).get_data(as_text=True))
        self.assertEqual(self.form(buyer,route+'/cancel').status_code,303)
        self.assertEqual(self.guest.get(route).status_code,404)
        self.assertEqual(buyer.get('/api'+route).json['status'],'05')

    def test_race_and_refund(self):
        buyer=self.user('buyer@example.test','01')
        ts=[self.user(f't{i}@example.test','02') for i in range(2)]
        rid=self.item(buyer)
        route=f'/api/requests/{rid}'
        bids=[self.post(t,route+'/bids',{'amount':900}).json['id'] for t in ts]
        uid=buyer.get('/api/session').json['user_id']
        def accept(bid):
            c=self.app.test_client()
            with c.session_transaction() as session:
                session['uid']=uid
            res=self.post(c,route+'/accept',{'bid_id':bid})
            return res.status_code,res.json
        with ThreadPoolExecutor(max_workers=2) as pool:
            results=list(pool.map(accept,bids))
        self.assertEqual(sorted(r[0] for r in results),[201,409])
        con=next(r[1] for r in results if r[0]==201)
        self.assertEqual(self.post(buyer,route+'/accept',{'bid_id':con['bid_id']}).status_code,200)
        payment=f"/api/contracts/{con['id']}/demo"
        self.assertEqual(self.post(buyer,payment+'/hold',{'amount':1}).status_code,400)
        self.assertEqual(self.post(buyer,payment+'/hold').status_code,200)
        self.assertEqual(self.post(buyer,payment+'/refund').json['payment_state'],'refunded')

    def timed_item(self, buyer, detail='テスト本文'):
        res=self.form(buyer,'/post',{'title':'期限付き相談','detail':detail,'budget':'1200',
                      'deadline':'2099-01-01T12:00','auction_deadline':'2099-01-01T10:00'})
        self.assertEqual(res.status_code,303)
        return res.location

    def expire(self, route):
        with self.store.db(write=True) as db:
            db.execute('UPDATE requests SET auction_deadline=? WHERE id=?',
                       ((datetime.now(timezone.utc)-timedelta(seconds=1)).isoformat(),int(route.rsplit('/',1)[1])))

    def test_long_body_post_edit_and_read(self):
        buyer=self.user('buyer@example.test','01')
        form=buyer.get('/post').get_data(as_text=True)
        self.assertIn('<textarea name="detail" required>',form)
        body='日本語の長い本文\n' * 2000 + '末尾の目印'
        route=self.timed_item(buyer,body)
        self.assertEqual(buyer.get('/api'+route).json['detail'],body)
        res=self.form(buyer,route+'/edit',{'title':'期限付き相談','detail':body+'追記','budget':'1200',
                      'deadline':'2099-01-01T12:00','auction_deadline':'2099-01-01T10:00'})
        self.assertEqual(res.status_code,303)
        self.assertEqual(buyer.get('/api'+route).json['detail'],body+'追記')

    def test_timed_lowest_and_tie_and_no_double_award(self):
        buyer=self.user('buyer@example.test','01')
        teachers=[self.user(f'bidder{i}@example.test','02') for i in range(4)]
        route=self.timed_item(buyer)
        rows=[self.post(c,'/api'+route+'/bids',{'amount':p}).json
              for c,p in zip(teachers,[1000,700,700])]
        listing='/api'+route+'/bids'
        expected=[{key:row[key] for key in ('id','amount','state')} for row in rows]
        self.assertEqual(buyer.get(listing).json,expected)
        self.assertEqual(teachers[0].get(listing).json,expected[:1])
        self.assertEqual(teachers[3].get(listing).json,[])
        data=teachers[3].get(route+'/auction').json
        self.assertEqual([b['id'] for b in data['bids']],[rows[i]['id'] for i in [1,2,0]])
        self.assertTrue(all('teacher_id' not in b for b in data['bids']))
        self.assertEqual(self.guest.get(route+'/auction').json['bids'],[])
        self.assertEqual(self.post(buyer,'/api'+route+'/accept',{'bid_id':rows[0]['id']}).status_code,409)
        self.expire(route)
        def status(_):
            with self.app.test_client() as client:
                return client.get(route+'/auction').status_code
        with ThreadPoolExecutor(max_workers=5) as pool:
            self.assertEqual(list(pool.map(status,range(8))),[404]*8)
        win=teachers[1].get(route+'/auction').json
        loss=teachers[2].get(route+'/auction').json
        self.assertEqual((win['own_state'],loss['own_state']),('02','03'))
        self.assertIsNone(loss['contract_id'])
        contract=buyer.get('/api/contracts/'+str(win['contract_id'])).json
        self.assertEqual((contract['amount'],contract['bid_id']),(700,rows[1]['id']))
        self.assertEqual(contract['teacher_id'],teachers[1].get('/api/session').json['user_id'])
        self.assertEqual(buyer.get(listing).json,
                         [dict(b,state=s) for b,s in zip(expected,('03','02','03'))])
        self.assertEqual(self.post(teachers[3],'/api'+route+'/bids',{'amount':100}).status_code,409)
        with self.store.db() as db:
            self.assertEqual(db.execute('SELECT count(*) AS total FROM contracts').fetchone()['total'],1)

    def test_schema_initialization_keeps_existing_requests(self):
        buyer=self.user('existing@example.test','01')
        rid=self.item(buyer)
        migrated=create_app({'TESTING':True,'MYSQL_CONFIG':self.app.config['MYSQL_CONFIG']})
        restored=migrated.test_client().get(f'/api/requests/{rid}').json
        self.assertEqual(restored['detail'],'基礎を相談したい')
        self.assertIsNone(restored['auction_deadline'])

    def test_timed_without_any_bids_and_invalid_cutoff(self):
        buyer=self.user('buyer@example.test','01')
        route=self.timed_item(buyer)
        self.expire(route)
        state=buyer.get(route+'/auction').json
        self.assertEqual(state['status'],'05')
        self.assertIsNone(state['contract_id'])
        self.assertEqual(self.form(buyer,'/post',{'title':'誤った日時','detail':'本文','budget':'1200',
                       'deadline':'2099-01-01T09:00','auction_deadline':'2099-01-01T10:00'}).status_code,400)

    def test_worker_awards_without_an_open_page(self):
        buyer=self.user('worker-buyer@example.test','01')
        teacher=self.user('worker-teacher@example.test','02')
        route=self.timed_item(buyer)
        bid=self.post(teacher,'/api'+route+'/bids',{'amount':650})
        self.assertEqual(bid.status_code,201)
        self.expire(route)
        running=create_app({'TESTING':True,'MYSQL_CONFIG':self.app.config['MYSQL_CONFIG'],'AUCTION_WORKER':True})
        stop,thread=running.extensions['auction_worker']
        try:
            finish=monotonic()+6
            while True:
                with self.store.db() as db:
                    winner=db.execute('SELECT bid_id FROM contracts').fetchone()
                if winner or monotonic()>=finish:
                    break
                sleep(.1)
            self.assertEqual(winner['bid_id'],bid.json['id'])
        finally:
            stop.set()
            thread.join(3)

if __name__=='__main__':
    unittest.main()
