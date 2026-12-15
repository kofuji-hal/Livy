PRAGMA foreign_keys=ON;
CREATE TABLE IF NOT EXISTS users (id INTEGER PRIMARY KEY, email TEXT NOT NULL UNIQUE, password_hash TEXT NOT NULL, role TEXT NOT NULL CHECK(role IN ('01','02')));
CREATE TABLE IF NOT EXISTS category (id INTEGER PRIMARY KEY, label TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS requests (
 id INTEGER PRIMARY KEY, owner_id INTEGER NOT NULL REFERENCES users(id),
 title TEXT NOT NULL, tag TEXT NOT NULL, detail TEXT NOT NULL,
 budget INTEGER NOT NULL CHECK(budget > 0), deadline TEXT NOT NULL,
 category_id INTEGER REFERENCES category(id),
 status TEXT NOT NULL DEFAULT '01' CHECK(status IN ('01','02','03','04','05')));
CREATE INDEX IF NOT EXISTS request_search ON requests(status,category_id,id);
CREATE TABLE IF NOT EXISTS bids (
 id INTEGER PRIMARY KEY, request_id INTEGER NOT NULL REFERENCES requests(id),
 teacher_id INTEGER NOT NULL REFERENCES users(id), amount INTEGER NOT NULL CHECK(amount>0),
 state TEXT NOT NULL DEFAULT '01' CHECK(state IN ('01','02','03','04')),
 UNIQUE(request_id,teacher_id), UNIQUE(request_id,id));
CREATE TABLE IF NOT EXISTS contracts (
 id INTEGER PRIMARY KEY, request_id INTEGER NOT NULL UNIQUE REFERENCES requests(id),
 bid_id INTEGER NOT NULL UNIQUE,
 FOREIGN KEY(request_id,bid_id) REFERENCES bids(request_id,id));
CREATE TABLE IF NOT EXISTS settlements (
 contract_id INTEGER PRIMARY KEY REFERENCES contracts(id),
 amount INTEGER NOT NULL CHECK(amount>0),
 state TEXT NOT NULL DEFAULT 'unpaid' CHECK(state IN ('unpaid','held','released','refunded','cancelled')));
INSERT OR IGNORE INTO category VALUES(1,'プログラミング'),(2,'デザイン');
