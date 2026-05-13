CREATE DATABASE mobile_bio_lab CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci;
USE mobile_bio_lab;

-- users
CREATE TABLE users (
  id INT NOT NULL AUTO_INCREMENT,
  first_name VARCHAR(100) DEFAULT NULL,
  last_name VARCHAR(100) DEFAULT NULL,
  username VARCHAR(100) NOT NULL UNIQUE,
  vu_id VARCHAR(50) DEFAULT NULL,
  vu_email VARCHAR(150) DEFAULT NULL UNIQUE,
  mobile_number VARCHAR(30) DEFAULT NULL,
  role ENUM('Student','Researcher','Technician','Admin') DEFAULT 'Student',
  city VARCHAR(100) DEFAULT NULL,
  profile_picture VARCHAR(255) DEFAULT NULL,
  password_hash VARCHAR(255) DEFAULT NULL,
  is_verified TINYINT(1) DEFAULT 0,
  is_approved TINYINT(1) DEFAULT 0,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  INDEX idx_role (role),
  INDEX idx_created_at (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

ALTER TABLE users
  ADD COLUMN activation_token VARCHAR(255) DEFAULT NULL,
  ADD UNIQUE KEY uq_activation_token (activation_token);
ALTER TABLE users
ADD COLUMN reset_token VARCHAR(255) DEFAULT NULL,
ADD COLUMN reset_token_expiry DATETIME DEFAULT NULL;


-- mobile_labs, lab_slots, reservations
CREATE TABLE mobile_labs (
  id INT NOT NULL AUTO_INCREMENT,
  name VARCHAR(150) NOT NULL,
  vehicle_number VARCHAR(60) NOT NULL UNIQUE,
  capacity INT DEFAULT 20,
  base_location VARCHAR(150) DEFAULT NULL,
  status ENUM('Active','Inactive','Maintenance') DEFAULT 'Active',
  contact_phone VARCHAR(30) DEFAULT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE lab_slots (
  id INT NOT NULL AUTO_INCREMENT,
  lab_id INT NOT NULL,
  slot_date DATE NOT NULL,
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  total_seats INT NOT NULL DEFAULT 10,
  seats_booked INT NOT NULL DEFAULT 0,
  status ENUM('Open','Full','Closed') DEFAULT 'Open',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  INDEX idx_slot_lab (lab_id),
  INDEX idx_slot_date (slot_date),
  CONSTRAINT fk_lab_slots_lab FOREIGN KEY (lab_id) REFERENCES mobile_labs (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE reservations (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    slot_date DATE NOT NULL,
    slot_time TIME NOT NULL,
    status ENUM('pending', 'confirmed', 'cancelled') DEFAULT 'pending',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- biological_samples
CREATE TABLE biological_samples (
  id INT NOT NULL AUTO_INCREMENT,
  user_id INT NOT NULL,
  sample_id VARCHAR(100) NOT NULL,
  collection_date DATE NOT NULL,
  collection_time TIME NOT NULL,
  sample_type VARCHAR(100) NOT NULL,
  geolocation VARCHAR(150) DEFAULT NULL,
  field_conditions VARCHAR(150) DEFAULT NULL,
  notes TEXT DEFAULT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_sample_user_sampleid (user_id, sample_id),
  INDEX idx_sample_type (sample_type),
  INDEX idx_collection_date (collection_date),
  CONSTRAINT fk_biological_samples_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- QR / barcode scans
CREATE TABLE sample_qr_scans (
  id INT NOT NULL AUTO_INCREMENT,
  sample_id INT DEFAULT NULL,
  scanned_by INT NOT NULL,
  code_value VARCHAR(255) NOT NULL,
  scanned_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  location VARCHAR(150) DEFAULT NULL,
  notes TEXT DEFAULT NULL,
  PRIMARY KEY (id),
  INDEX idx_scan_sample (sample_id),
  CONSTRAINT fk_qr_sample FOREIGN KEY (sample_id) REFERENCES biological_samples (id) ON DELETE SET NULL,
  CONSTRAINT fk_qr_scanned_by FOREIGN KEY (scanned_by) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- BLE devices and readings
CREATE TABLE ble_devices (
  id INT NOT NULL AUTO_INCREMENT,
  name VARCHAR(150) NOT NULL,
  device_identifier VARCHAR(200) NOT NULL UNIQUE,
  manufacturer VARCHAR(150) DEFAULT NULL,
  device_type VARCHAR(100) DEFAULT NULL,
  lab_id INT DEFAULT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  INDEX idx_device_type (device_type),
  CONSTRAINT fk_ble_lab FOREIGN KEY (lab_id) REFERENCES mobile_labs (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE ble_readings (
  id INT NOT NULL AUTO_INCREMENT,
  device_id INT NOT NULL,
  sample_id INT DEFAULT NULL,
  user_id INT DEFAULT NULL,
  recorded_at DATETIME NOT NULL,
  sensor_data JSON NOT NULL,
  raw_payload BLOB DEFAULT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  INDEX idx_br_device (device_id),
  INDEX idx_br_sample (sample_id),
  CONSTRAINT fk_ble_readings_device FOREIGN KEY (device_id) REFERENCES ble_devices (id) ON DELETE CASCADE,
  CONSTRAINT fk_ble_readings_sample FOREIGN KEY (sample_id) REFERENCES biological_samples (id) ON DELETE SET NULL,
  CONSTRAINT fk_ble_readings_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- Reports, charts
CREATE TABLE reports (
  id INT NOT NULL AUTO_INCREMENT,
  created_by INT NOT NULL,
  title VARCHAR(255) NOT NULL,
  description TEXT DEFAULT NULL,
  report_type ENUM('SampleSummary','TimeSeries','Custom') DEFAULT 'Custom',
  parameters JSON DEFAULT NULL,
  analysis_results JSON DEFAULT NULL,
  generated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  INDEX idx_reports_by_creator (created_by),
  CONSTRAINT fk_reports_user FOREIGN KEY (created_by) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE report_charts (
  id INT NOT NULL AUTO_INCREMENT,
  report_id INT NOT NULL,
  chart_type ENUM('line','bar','pie','map','table') DEFAULT 'line',
  chart_meta JSON DEFAULT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  INDEX idx_rc_report (report_id),
  CONSTRAINT fk_report_charts_report FOREIGN KEY (report_id) REFERENCES reports (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- Sharing sample data
CREATE TABLE shared_links (
  id INT NOT NULL AUTO_INCREMENT,
  resource_type ENUM('Sample','Report','Attachment') NOT NULL,
  resource_id VARCHAR(255) NOT NULL,
  created_by INT NOT NULL,
  token VARCHAR(255) NOT NULL UNIQUE,
  expires_at DATETIME DEFAULT NULL,
  allowed_emails TEXT DEFAULT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  INDEX idx_shared_by (created_by),
  CONSTRAINT fk_shared_user FOREIGN KEY (created_by) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- Protocols & categories
CREATE TABLE protocol_categories (
  id INT NOT NULL AUTO_INCREMENT,
  name VARCHAR(150) NOT NULL UNIQUE,
  description TEXT DEFAULT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE protocols (
  id INT NOT NULL AUTO_INCREMENT,
  category_id INT DEFAULT NULL,
  title VARCHAR(255) NOT NULL,
  content TEXT NOT NULL,
  version VARCHAR(50) DEFAULT '1.0',
  created_by INT DEFAULT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  is_published TINYINT(1) DEFAULT 1,
  PRIMARY KEY (id),
  INDEX idx_protocol_category (category_id),
  CONSTRAINT fk_protocols_category FOREIGN KEY (category_id) REFERENCES protocol_categories (id) ON DELETE SET NULL,
  CONSTRAINT fk_protocols_user FOREIGN KEY (created_by) REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
ALTER TABLE protocols 
ADD COLUMN sample_type VARCHAR(100) DEFAULT NULL,
ADD COLUMN experiment_type VARCHAR(100) DEFAULT NULL;
-- Full-text index for search (title + content)
ALTER TABLE protocols ADD FULLTEXT INDEX ft_protocol_title_content (title, content);

-- Notifications
CREATE TABLE notifications (
  id INT NOT NULL AUTO_INCREMENT,
  user_id INT NOT NULL,
  type VARCHAR(100) DEFAULT NULL,
  title VARCHAR(255) DEFAULT NULL,
  body TEXT DEFAULT NULL,
  data  VARCHAR(255) DEFAULT NULL,
  is_read TINYINT(1) DEFAULT 0,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  INDEX idx_notifications_user (user_id),
  CONSTRAINT fk_notifications_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- Admin logs & activity history
CREATE TABLE admin_logs (
  id INT NOT NULL AUTO_INCREMENT,
  admin_user_id INT NOT NULL,
  action VARCHAR(150) NOT NULL,
  target_table VARCHAR(100) DEFAULT NULL,
  target_id INT DEFAULT NULL,
  details JSON DEFAULT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  INDEX idx_admin_logs_admin (admin_user_id),
  CONSTRAINT fk_admin_logs_user FOREIGN KEY (admin_user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE activity_history (
  id INT NOT NULL AUTO_INCREMENT,
  user_id INT NOT NULL,
  activity_type VARCHAR(150) NOT NULL,
  description TEXT DEFAULT NULL,
  metadata JSON DEFAULT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  INDEX idx_activity_user (user_id),
  CONSTRAINT fk_activity_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;