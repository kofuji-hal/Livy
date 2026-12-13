from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from backend.web import create_app


class LivyTest(unittest.TestCase):
    def setUp(self):
        self.tmp=TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.app=create_app({'TESTING':True,'DATABASE':str(Path(self.tmp.name)/'test.sqlite3')})
        self.guest=self.app.test_client()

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

if __name__=='__main__':
    unittest.main()
