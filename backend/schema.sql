CREATE TABLE IF NOT EXISTS users (
 id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
 email VARCHAR(254) NOT NULL UNIQUE,
 password_hash VARCHAR(255) NOT NULL,
 role CHAR(2) NOT NULL CHECK(role IN ('01','02'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS category (
 id BIGINT UNSIGNED NOT NULL PRIMARY KEY,
 label VARCHAR(100) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS requests (
 id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
 owner_id BIGINT UNSIGNED NOT NULL,
 title VARCHAR(20) NOT NULL,
 tag VARCHAR(20) NOT NULL,
 detail LONGTEXT NOT NULL,
 budget INT UNSIGNED NOT NULL CHECK(budget > 0),
 deadline VARCHAR(40) NOT NULL,
 auction_deadline VARCHAR(40) NULL,
 category_id BIGINT UNSIGNED NULL,
 status CHAR(2) NOT NULL DEFAULT '01' CHECK(status IN ('01','02','03','04','05')),
 CONSTRAINT requests_owner_fk FOREIGN KEY(owner_id) REFERENCES users(id),
 CONSTRAINT requests_category_fk FOREIGN KEY(category_id) REFERENCES category(id),
 INDEX request_search(status,category_id,id),
 INDEX request_auction_deadline(status,auction_deadline)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS bids (
 id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
 request_id BIGINT UNSIGNED NOT NULL,
 teacher_id BIGINT UNSIGNED NOT NULL,
 amount INT UNSIGNED NOT NULL CHECK(amount>0),
 state CHAR(2) NOT NULL DEFAULT '01' CHECK(state IN ('01','02','03','04')),
 CONSTRAINT bids_request_fk FOREIGN KEY(request_id) REFERENCES requests(id),
 CONSTRAINT bids_teacher_fk FOREIGN KEY(teacher_id) REFERENCES users(id),
 UNIQUE KEY bids_request_teacher(request_id,teacher_id),
 UNIQUE KEY bids_request_id(request_id,id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS contracts (
 id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
 request_id BIGINT UNSIGNED NOT NULL UNIQUE,
 bid_id BIGINT UNSIGNED NOT NULL UNIQUE,
 CONSTRAINT contracts_request_fk FOREIGN KEY(request_id) REFERENCES requests(id),
 CONSTRAINT contracts_bid_fk FOREIGN KEY(request_id,bid_id) REFERENCES bids(request_id,id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS settlements (
 contract_id BIGINT UNSIGNED NOT NULL PRIMARY KEY,
 amount INT UNSIGNED NOT NULL CHECK(amount>0),
 state VARCHAR(10) NOT NULL DEFAULT 'unpaid' CHECK(state IN ('unpaid','held','released','refunded','cancelled')),
 CONSTRAINT settlements_contract_fk FOREIGN KEY(contract_id) REFERENCES contracts(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
INSERT IGNORE INTO category(id,label) VALUES(1,'プログラミング'),(2,'デザイン');
