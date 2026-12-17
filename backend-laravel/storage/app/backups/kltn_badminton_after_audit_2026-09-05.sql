-- MySQL dump 10.13  Distrib 9.1.0, for Win64 (x86_64)
--
-- Host: 127.0.0.1    Database: kltn_badminton
-- ------------------------------------------------------
-- Server version	9.1.0

/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!50503 SET NAMES utf8mb4 */;
/*!40103 SET @OLD_TIME_ZONE=@@TIME_ZONE */;
/*!40103 SET TIME_ZONE='+00:00' */;
/*!40014 SET @OLD_UNIQUE_CHECKS=@@UNIQUE_CHECKS, UNIQUE_CHECKS=0 */;
/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;
/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO' */;
/*!40111 SET @OLD_SQL_NOTES=@@SQL_NOTES, SQL_NOTES=0 */;

--
-- Table structure for table `booking_histories`
--

DROP TABLE IF EXISTS `booking_histories`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `booking_histories` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `booking_id` bigint unsigned NOT NULL,
  `admin_id` bigint unsigned DEFAULT NULL,
  `action` varchar(30) COLLATE utf8mb4_unicode_ci NOT NULL,
  `reason` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `old_court_id` bigint unsigned DEFAULT NULL,
  `new_court_id` bigint unsigned DEFAULT NULL,
  `old_booking_date` date DEFAULT NULL,
  `new_booking_date` date DEFAULT NULL,
  `old_start_time` time DEFAULT NULL,
  `new_start_time` time DEFAULT NULL,
  `old_end_time` time DEFAULT NULL,
  `new_end_time` time DEFAULT NULL,
  `old_status` varchar(30) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `new_status` varchar(30) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `booking_histories_booking_id_foreign` (`booking_id`),
  KEY `booking_histories_admin_id_foreign` (`admin_id`),
  KEY `booking_histories_old_court_id_foreign` (`old_court_id`),
  KEY `booking_histories_new_court_id_foreign` (`new_court_id`),
  CONSTRAINT `booking_histories_admin_id_foreign` FOREIGN KEY (`admin_id`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `booking_histories_booking_id_foreign` FOREIGN KEY (`booking_id`) REFERENCES `bookings` (`id`) ON DELETE CASCADE,
  CONSTRAINT `booking_histories_new_court_id_foreign` FOREIGN KEY (`new_court_id`) REFERENCES `courts` (`id`) ON DELETE SET NULL,
  CONSTRAINT `booking_histories_old_court_id_foreign` FOREIGN KEY (`old_court_id`) REFERENCES `courts` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB AUTO_INCREMENT=10 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `booking_histories`
--

LOCK TABLES `booking_histories` WRITE;
/*!40000 ALTER TABLE `booking_histories` DISABLE KEYS */;
INSERT INTO `booking_histories` VALUES (1,2,1,'mark_paid',NULL,1,1,'2026-09-05','2026-09-05','17:00:00','17:00:00','19:00:00','19:00:00','pending','pending','2026-09-04 18:58:03','2026-09-04 18:58:03'),(2,2,1,'mark_paid',NULL,1,1,'2026-09-05','2026-09-05','17:00:00','17:00:00','19:00:00','19:00:00','pending','pending','2026-09-04 18:58:04','2026-09-04 18:58:04'),(3,2,1,'confirm',NULL,1,1,'2026-09-05','2026-09-05','17:00:00','17:00:00','19:00:00','19:00:00','pending','confirmed','2026-09-04 18:58:06','2026-09-04 18:58:06'),(4,2,1,'start',NULL,1,1,'2026-09-05','2026-09-05','17:00:00','17:00:00','19:00:00','19:00:00','confirmed','in_use','2026-09-04 18:58:08','2026-09-04 18:58:08'),(5,2,1,'complete',NULL,1,1,'2026-09-05','2026-09-05','17:00:00','17:00:00','19:00:00','19:00:00','in_use','completed','2026-09-04 18:58:11','2026-09-04 18:58:11'),(6,2,1,'mark_paid',NULL,1,1,'2026-09-05','2026-09-05','17:00:00','17:00:00','19:00:00','19:00:00','completed','completed','2026-09-04 18:58:13','2026-09-04 18:58:13'),(7,2,1,'mark_paid',NULL,1,1,'2026-09-05','2026-09-05','17:00:00','17:00:00','19:00:00','19:00:00','completed','completed','2026-09-04 18:58:17','2026-09-04 18:58:17'),(8,2,1,'mark_paid',NULL,1,1,'2026-09-05','2026-09-05','17:00:00','17:00:00','19:00:00','19:00:00','completed','completed','2026-09-04 19:17:28','2026-09-04 19:17:28'),(9,2,1,'mark_paid',NULL,1,1,'2026-09-05','2026-09-05','17:00:00','17:00:00','19:00:00','19:00:00','completed','completed','2026-09-04 19:19:56','2026-09-04 19:19:56');
/*!40000 ALTER TABLE `booking_histories` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `bookings`
--

DROP TABLE IF EXISTS `bookings`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `bookings` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `user_id` bigint unsigned NOT NULL,
  `court_id` bigint unsigned NOT NULL,
  `booking_date` date NOT NULL,
  `start_time` time NOT NULL,
  `end_time` time NOT NULL,
  `total_price` bigint unsigned NOT NULL,
  `status` varchar(30) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'pending',
  `payment_status` varchar(30) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'unpaid',
  `payment_method` varchar(30) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `payment_expires_at` timestamp NULL DEFAULT NULL,
  `note` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `action_reason` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `bookings_user_id_foreign` (`user_id`),
  KEY `bookings_court_id_booking_date_start_time_index` (`court_id`,`booking_date`,`start_time`),
  CONSTRAINT `bookings_court_id_foreign` FOREIGN KEY (`court_id`) REFERENCES `courts` (`id`) ON DELETE RESTRICT,
  CONSTRAINT `bookings_user_id_foreign` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=7 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `bookings`
--

LOCK TABLES `bookings` WRITE;
/*!40000 ALTER TABLE `bookings` DISABLE KEYS */;
INSERT INTO `bookings` VALUES (2,4,1,'2026-09-05','17:00:00','19:00:00',40000,'completed','unpaid',NULL,NULL,NULL,NULL,'2026-09-04 18:29:14','2026-09-04 18:58:11'),(3,4,1,'2026-09-05','18:00:00','19:00:00',20000,'pending','unpaid',NULL,NULL,NULL,NULL,'2026-09-04 19:20:26','2026-09-04 19:20:26'),(4,4,2,'2026-09-05','13:00:00','15:00:00',70000,'cancelled','expired','momo','2026-09-04 20:17:00',NULL,'Hết thời gian thanh toán MoMo','2026-09-04 20:07:00','2026-09-04 23:34:23'),(5,4,2,'2026-09-05','12:00:00','13:00:00',35000,'pending','pending','momo','2026-09-04 23:46:12',NULL,NULL,'2026-09-04 23:36:12','2026-09-04 23:36:12'),(6,4,2,'2026-09-05','19:00:00','20:00:00',35000,'pending','pending','momo','2026-09-04 23:48:56',NULL,NULL,'2026-09-04 23:38:56','2026-09-04 23:38:56');
/*!40000 ALTER TABLE `bookings` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `cache`
--

DROP TABLE IF EXISTS `cache`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `cache` (
  `key` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `value` mediumtext COLLATE utf8mb4_unicode_ci NOT NULL,
  `expiration` int NOT NULL,
  PRIMARY KEY (`key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `cache`
--

LOCK TABLES `cache` WRITE;
/*!40000 ALTER TABLE `cache` DISABLE KEYS */;
/*!40000 ALTER TABLE `cache` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `cache_locks`
--

DROP TABLE IF EXISTS `cache_locks`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `cache_locks` (
  `key` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `owner` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `expiration` int NOT NULL,
  PRIMARY KEY (`key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `cache_locks`
--

LOCK TABLES `cache_locks` WRITE;
/*!40000 ALTER TABLE `cache_locks` DISABLE KEYS */;
/*!40000 ALTER TABLE `cache_locks` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `courts`
--

DROP TABLE IF EXISTS `courts`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `courts` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `code` varchar(20) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `name` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `area` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `price` bigint unsigned NOT NULL,
  `opening_time` time NOT NULL DEFAULT '06:00:00',
  `closing_time` time NOT NULL DEFAULT '22:00:00',
  `amenities` json DEFAULT NULL,
  `rating` decimal(2,1) NOT NULL DEFAULT '0.0',
  `image` text COLLATE utf8mb4_unicode_ci,
  `status` enum('Hoạt động','Bảo trì') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Hoạt động',
  `maintenance_reason` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `maintenance_description` text COLLATE utf8mb4_unicode_ci,
  `maintenance_start` date DEFAULT NULL,
  `maintenance_end` date DEFAULT NULL,
  `maintenance_source` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `courts_code_unique` (`code`)
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `courts`
--

LOCK TABLES `courts` WRITE;
/*!40000 ALTER TABLE `courts` DISABLE KEYS */;
INSERT INTO `courts` VALUES (1,'S03','Sân gì đó','Nguyễn Văn Cừ,Quận 7,TpHCM',20000,'10:00:00','22:04:00','[\"Giữ xe\", \"Phòng thay đồ\", \"Wifi\", \"Cho thuê vợt\", \"Nước uống\"]',0.0,'http://127.0.0.1:8080/storage/courts/FM3imoQUJf0hwWFzLrTaSZFyBzchbDHlPhKMT39D.jpg','Hoạt động',NULL,NULL,NULL,NULL,NULL,'2026-09-04 17:11:27','2026-09-04 18:20:54'),(2,'S02','Sân gì đó','Nguyễn Văn Cừ,Quận 7,TpHCM',35000,'06:00:00','22:00:00','[\"Giữ xe\", \"Phòng thay đồ\", \"Wifi\"]',0.0,'http://127.0.0.1:8080/storage/courts/WrIrmKEGDoH2PLNjfOl7QXZkZwtvhMRZvI3zj1iy.jpg','Hoạt động',NULL,NULL,NULL,NULL,NULL,'2026-09-04 18:22:41','2026-09-04 19:22:23');
/*!40000 ALTER TABLE `courts` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `equipment`
--

DROP TABLE IF EXISTS `equipment`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `equipment` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `name` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `code` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `court_id` bigint unsigned DEFAULT NULL,
  `category` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `purchase_date` date DEFAULT NULL,
  `note` text COLLATE utf8mb4_unicode_ci,
  `is_active` tinyint(1) NOT NULL DEFAULT '1',
  `status` enum('Tốt','Cần bảo dưỡng','Hỏng','Đang sửa') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Tốt',
  `repair_reason` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `repair_description` text COLLATE utf8mb4_unicode_ci,
  `repair_start` date DEFAULT NULL,
  `repair_end` date DEFAULT NULL,
  `repair_cost` bigint unsigned NOT NULL DEFAULT '0',
  `technician` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `blocks_court` tinyint(1) NOT NULL DEFAULT '0',
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `equipment_code_unique` (`code`),
  KEY `equipment_court_id_foreign` (`court_id`),
  CONSTRAINT `equipment_court_id_foreign` FOREIGN KEY (`court_id`) REFERENCES `courts` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB AUTO_INCREMENT=5 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `equipment`
--

LOCK TABLES `equipment` WRITE;
/*!40000 ALTER TABLE `equipment` DISABLE KEYS */;
INSERT INTO `equipment` VALUES (1,'cột đền','1',1,'Chiếu sáng','2026-08-29','dsadasd',0,'Tốt',NULL,NULL,NULL,NULL,0,NULL,0,'2026-09-04 18:04:32','2026-09-04 18:21:51'),(2,'cột gì đó','2',1,'Cơ sở','2026-08-29',NULL,0,'Tốt',NULL,NULL,NULL,NULL,0,NULL,0,'2026-09-04 18:30:11','2026-09-04 18:47:16'),(3,'lưới hư','100',2,'Cơ sở vật chất','2026-09-04','123',0,'Tốt',NULL,NULL,NULL,NULL,0,NULL,0,'2026-09-04 18:46:15','2026-09-04 18:53:40'),(4,'cái gì đó hư','500',NULL,'Điện - nước','2026-09-05',NULL,0,'Tốt',NULL,NULL,NULL,NULL,0,NULL,0,'2026-09-04 18:54:46','2026-09-04 19:22:20');
/*!40000 ALTER TABLE `equipment` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `failed_jobs`
--

DROP TABLE IF EXISTS `failed_jobs`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `failed_jobs` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `uuid` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `connection` text COLLATE utf8mb4_unicode_ci NOT NULL,
  `queue` text COLLATE utf8mb4_unicode_ci NOT NULL,
  `payload` longtext COLLATE utf8mb4_unicode_ci NOT NULL,
  `exception` longtext COLLATE utf8mb4_unicode_ci NOT NULL,
  `failed_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `failed_jobs_uuid_unique` (`uuid`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `failed_jobs`
--

LOCK TABLES `failed_jobs` WRITE;
/*!40000 ALTER TABLE `failed_jobs` DISABLE KEYS */;
/*!40000 ALTER TABLE `failed_jobs` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `job_batches`
--

DROP TABLE IF EXISTS `job_batches`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `job_batches` (
  `id` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `name` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `total_jobs` int NOT NULL,
  `pending_jobs` int NOT NULL,
  `failed_jobs` int NOT NULL,
  `failed_job_ids` longtext COLLATE utf8mb4_unicode_ci NOT NULL,
  `options` mediumtext COLLATE utf8mb4_unicode_ci,
  `cancelled_at` int DEFAULT NULL,
  `created_at` int NOT NULL,
  `finished_at` int DEFAULT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `job_batches`
--

LOCK TABLES `job_batches` WRITE;
/*!40000 ALTER TABLE `job_batches` DISABLE KEYS */;
/*!40000 ALTER TABLE `job_batches` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `jobs`
--

DROP TABLE IF EXISTS `jobs`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `jobs` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `queue` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `payload` longtext COLLATE utf8mb4_unicode_ci NOT NULL,
  `attempts` tinyint unsigned NOT NULL,
  `reserved_at` int unsigned DEFAULT NULL,
  `available_at` int unsigned NOT NULL,
  `created_at` int unsigned NOT NULL,
  PRIMARY KEY (`id`),
  KEY `jobs_queue_index` (`queue`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `jobs`
--

LOCK TABLES `jobs` WRITE;
/*!40000 ALTER TABLE `jobs` DISABLE KEYS */;
/*!40000 ALTER TABLE `jobs` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `migrations`
--

DROP TABLE IF EXISTS `migrations`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `migrations` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `migration` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `batch` int NOT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=16 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `migrations`
--

LOCK TABLES `migrations` WRITE;
/*!40000 ALTER TABLE `migrations` DISABLE KEYS */;
INSERT INTO `migrations` VALUES (1,'0001_01_01_000000_create_users_table',1),(2,'0001_01_01_000001_create_cache_table',1),(3,'0001_01_01_000002_create_jobs_table',1),(4,'2026_09_04_122238_create_personal_access_tokens_table',1),(5,'2026_09_04_130000_create_courts_table',1),(6,'2026_09_04_130100_create_bookings_table',1),(7,'2026_09_04_130200_create_equipment_table',1),(8,'2026_09_04_130300_create_notifications_table',1),(9,'2026_09_04_130450_create_password_reset_otps_table',1),(10,'2026_09_04_164842_add_schedule_fields_to_courts_table',2),(11,'2026_09_05_002121_add_management_fields_to_equipment_table',3),(12,'2026_09_05_002143_create_repair_tickets_table',3),(13,'2026_09_05_011156_add_management_fields_to_bookings_table',4),(14,'2026_09_05_011229_create_booking_histories_table',4),(15,'2026_09_05_160000_create_payments_table',5);
/*!40000 ALTER TABLE `migrations` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `notifications`
--

DROP TABLE IF EXISTS `notifications`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `notifications` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `user_id` bigint unsigned NOT NULL,
  `booking_id` bigint unsigned DEFAULT NULL,
  `title` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `message` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `send_at` datetime NOT NULL,
  `status` enum('pending','sent','failed') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'pending',
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `notifications_user_id_foreign` (`user_id`),
  KEY `notifications_booking_id_foreign` (`booking_id`),
  CONSTRAINT `notifications_booking_id_foreign` FOREIGN KEY (`booking_id`) REFERENCES `bookings` (`id`) ON DELETE CASCADE,
  CONSTRAINT `notifications_user_id_foreign` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=7 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `notifications`
--

LOCK TABLES `notifications` WRITE;
/*!40000 ALTER TABLE `notifications` DISABLE KEYS */;
INSERT INTO `notifications` VALUES (2,4,2,'Đã tiếp nhận yêu cầu đặt sân','Phiếu đặt sân đang chờ quản trị viên xác nhận.','2026-09-05 01:29:14','pending','2026-09-04 18:29:14','2026-09-04 18:29:14'),(3,4,3,'Đã tiếp nhận yêu cầu đặt sân','Phiếu đặt sân đang chờ quản trị viên xác nhận.','2026-09-05 02:20:26','pending','2026-09-04 19:20:26','2026-09-04 19:20:26'),(4,4,4,'Đã tiếp nhận yêu cầu đặt sân','Phiếu đang giữ chỗ 10 phút và chờ thanh toán MoMo.','2026-09-05 03:07:00','pending','2026-09-04 20:07:00','2026-09-04 20:07:00'),(5,4,5,'Đã tiếp nhận yêu cầu đặt sân','Phiếu đang giữ chỗ 10 phút và chờ thanh toán MoMo.','2026-09-05 06:36:12','pending','2026-09-04 23:36:12','2026-09-04 23:36:12'),(6,4,6,'Đã tiếp nhận yêu cầu đặt sân','Phiếu đang giữ chỗ 10 phút và chờ thanh toán MoMo.','2026-09-05 06:38:56','pending','2026-09-04 23:38:56','2026-09-04 23:38:56');
/*!40000 ALTER TABLE `notifications` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `password_reset_otps`
--

DROP TABLE IF EXISTS `password_reset_otps`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `password_reset_otps` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `email` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `otp_hash` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `attempts` int unsigned NOT NULL DEFAULT '0',
  `expires_at` timestamp NOT NULL,
  `resend_available_at` timestamp NOT NULL,
  `verified_at` timestamp NULL DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `password_reset_otps_email_unique` (`email`)
) ENGINE=InnoDB AUTO_INCREMENT=12 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `password_reset_otps`
--

LOCK TABLES `password_reset_otps` WRITE;
/*!40000 ALTER TABLE `password_reset_otps` DISABLE KEYS */;
INSERT INTO `password_reset_otps` VALUES (11,'ngucho755@gmail.com','$2y$12$XOexuPGhuBp9KKb3GCq1y.eafilzwlXC0ZIDskA0vmVIDthyqgGJi',0,'2026-09-04 09:34:44','2026-09-04 09:30:44',NULL,'2026-09-04 09:29:44','2026-09-04 09:29:44');
/*!40000 ALTER TABLE `password_reset_otps` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `password_reset_tokens`
--

DROP TABLE IF EXISTS `password_reset_tokens`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `password_reset_tokens` (
  `email` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `token` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`email`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `password_reset_tokens`
--

LOCK TABLES `password_reset_tokens` WRITE;
/*!40000 ALTER TABLE `password_reset_tokens` DISABLE KEYS */;
/*!40000 ALTER TABLE `password_reset_tokens` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `payments`
--

DROP TABLE IF EXISTS `payments`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `payments` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `booking_id` bigint unsigned NOT NULL,
  `order_id` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `request_id` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `amount` bigint unsigned NOT NULL,
  `status` varchar(30) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'pending',
  `trans_id` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `pay_url` text COLLATE utf8mb4_unicode_ci,
  `result_code` int DEFAULT NULL,
  `message` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `response_data` json DEFAULT NULL,
  `paid_at` timestamp NULL DEFAULT NULL,
  `expires_at` timestamp NULL DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `payments_order_id_unique` (`order_id`),
  UNIQUE KEY `payments_request_id_unique` (`request_id`),
  KEY `payments_booking_id_foreign` (`booking_id`),
  CONSTRAINT `payments_booking_id_foreign` FOREIGN KEY (`booking_id`) REFERENCES `bookings` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `payments`
--

LOCK TABLES `payments` WRITE;
/*!40000 ALTER TABLE `payments` DISABLE KEYS */;
/*!40000 ALTER TABLE `payments` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `personal_access_tokens`
--

DROP TABLE IF EXISTS `personal_access_tokens`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `personal_access_tokens` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `tokenable_type` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `tokenable_id` bigint unsigned NOT NULL,
  `name` text COLLATE utf8mb4_unicode_ci NOT NULL,
  `token` varchar(64) COLLATE utf8mb4_unicode_ci NOT NULL,
  `abilities` text COLLATE utf8mb4_unicode_ci,
  `last_used_at` timestamp NULL DEFAULT NULL,
  `expires_at` timestamp NULL DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `personal_access_tokens_token_unique` (`token`),
  KEY `personal_access_tokens_tokenable_type_tokenable_id_index` (`tokenable_type`,`tokenable_id`),
  KEY `personal_access_tokens_expires_at_index` (`expires_at`)
) ENGINE=InnoDB AUTO_INCREMENT=20 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `personal_access_tokens`
--

LOCK TABLES `personal_access_tokens` WRITE;
/*!40000 ALTER TABLE `personal_access_tokens` DISABLE KEYS */;
INSERT INTO `personal_access_tokens` VALUES (14,'App\\Models\\User',1,'react-app','da8751ca39f6390cc9cee8ed0760c889f7641b4ce5ad64dc0a680f3045db8991','[\"*\"]','2026-09-04 20:06:53',NULL,'2026-09-04 18:20:17','2026-09-04 20:06:53'),(15,'App\\Models\\User',4,'react-app','b11d928ef6d020538927a6c5e50c21ab3f27467daa02bb26a7114c66ff0428e4','[\"*\"]','2026-09-04 18:47:22',NULL,'2026-09-04 18:20:46','2026-09-04 18:47:22'),(16,'App\\Models\\User',4,'react-app','80dfaa1b0b5c7cd4e6c2d27b270e04740503f0fe546fd374fa934e846c1e10f2','[\"*\"]','2026-09-04 20:07:00',NULL,'2026-09-04 18:49:46','2026-09-04 20:07:00'),(18,'App\\Models\\User',4,'react-app','132b4ea9eb973e55fca67b320013948624fee9ba0ca9e75c87c9157a63ce9104','[\"*\"]','2026-09-04 23:43:11',NULL,'2026-09-04 23:36:07','2026-09-04 23:43:11'),(19,'App\\Models\\User',1,'react-app','0618e47deecdab66f8ff3acba1e746db24c86281226c72c4c5b52cf81c7df1c9','[\"*\"]','2026-09-04 23:43:12',NULL,'2026-09-04 23:39:15','2026-09-04 23:43:12');
/*!40000 ALTER TABLE `personal_access_tokens` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `repair_tickets`
--

DROP TABLE IF EXISTS `repair_tickets`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `repair_tickets` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `equipment_id` bigint unsigned NOT NULL,
  `court_id` bigint unsigned DEFAULT NULL,
  `reason` varchar(200) COLLATE utf8mb4_unicode_ci NOT NULL,
  `description` text COLLATE utf8mb4_unicode_ci,
  `start_date` date NOT NULL,
  `expected_end_date` date NOT NULL,
  `technician` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `estimated_cost` bigint unsigned NOT NULL DEFAULT '0',
  `actual_cost` bigint unsigned DEFAULT NULL,
  `blocks_court` tinyint(1) NOT NULL DEFAULT '0',
  `status` enum('in_progress','completed','cancelled') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'in_progress',
  `completed_at` timestamp NULL DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `repair_tickets_equipment_id_status_index` (`equipment_id`,`status`),
  KEY `repair_tickets_court_id_start_date_expected_end_date_index` (`court_id`,`start_date`,`expected_end_date`),
  CONSTRAINT `repair_tickets_court_id_foreign` FOREIGN KEY (`court_id`) REFERENCES `courts` (`id`) ON DELETE SET NULL,
  CONSTRAINT `repair_tickets_equipment_id_foreign` FOREIGN KEY (`equipment_id`) REFERENCES `equipment` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=5 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `repair_tickets`
--

LOCK TABLES `repair_tickets` WRITE;
/*!40000 ALTER TABLE `repair_tickets` DISABLE KEYS */;
INSERT INTO `repair_tickets` VALUES (1,1,1,'Máy lạnh / quạt hỏng',NULL,'2026-09-05','2026-09-05',NULL,0,0,0,'completed','2026-09-04 18:21:26','2026-09-04 18:04:50','2026-09-04 18:21:26'),(2,2,1,'Vợt thuê nứt, hỏng',NULL,'2026-09-05','2026-09-05',NULL,0,0,0,'completed','2026-09-04 18:47:13','2026-09-04 18:30:25','2026-09-04 18:47:13'),(3,3,2,'Đèn chập chờn / hỏng','ádsda','2026-09-05','2026-09-05','nguyễn văn tèo',8000,8000,1,'completed','2026-09-04 18:53:36','2026-09-04 18:47:06','2026-09-04 18:53:36'),(4,4,NULL,'Khóa tủ đồ kẹt',NULL,'2026-09-05','2026-09-05',NULL,0,0,0,'completed','2026-09-04 19:21:56','2026-09-04 18:55:21','2026-09-04 19:21:56');
/*!40000 ALTER TABLE `repair_tickets` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `sessions`
--

DROP TABLE IF EXISTS `sessions`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `sessions` (
  `id` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `user_id` bigint unsigned DEFAULT NULL,
  `ip_address` varchar(45) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `user_agent` text COLLATE utf8mb4_unicode_ci,
  `payload` longtext COLLATE utf8mb4_unicode_ci NOT NULL,
  `last_activity` int NOT NULL,
  PRIMARY KEY (`id`),
  KEY `sessions_user_id_index` (`user_id`),
  KEY `sessions_last_activity_index` (`last_activity`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `sessions`
--

LOCK TABLES `sessions` WRITE;
/*!40000 ALTER TABLE `sessions` DISABLE KEYS */;
/*!40000 ALTER TABLE `sessions` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `users`
--

DROP TABLE IF EXISTS `users`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `users` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `name` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `email` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `email_verified_at` timestamp NULL DEFAULT NULL,
  `password` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `phone` varchar(20) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `role` enum('user','admin') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'user',
  `status` enum('active','blocked') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'active',
  `reminder_enabled` tinyint(1) NOT NULL DEFAULT '1',
  `remember_token` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `users_email_unique` (`email`)
) ENGINE=InnoDB AUTO_INCREMENT=5 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `users`
--

LOCK TABLES `users` WRITE;
/*!40000 ALTER TABLE `users` DISABLE KEYS */;
INSERT INTO `users` VALUES (1,'Nguyễn Cao Anh Minh','anhminh20221@gmail.com',NULL,'$2y$12$.EbsznLimf.gK.DCK4roReiiIMN6h40ai.Ko/okDYw18xsdbMmnDS','0908784846','admin','active',1,NULL,'2026-09-04 06:57:13','2026-09-04 09:39:02'),(3,'Nguyễn Cao Wubi','ngucho750@gmail.com',NULL,'$2y$12$rfAuDCUWMfqpweo9IBdZDeIIw4tZe6XXtVqYQwdc5Q.FMrKVl9ym.','0902774617','user','active',1,NULL,'2026-09-04 09:31:32','2026-09-04 09:35:14'),(4,'Nguyễn Minh Đức','quanle070428@gmail.com',NULL,'$2y$12$qBqDLmoDPtzQ342sqITAruBlYGmosmPOfIhl/JM32CTWqQ3sLYKVS','0908784846','user','active',1,NULL,'2026-09-04 09:52:25','2026-09-04 17:14:26');
/*!40000 ALTER TABLE `users` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Dumping routines for database 'kltn_badminton'
--
/*!40103 SET TIME_ZONE=@OLD_TIME_ZONE */;

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;

-- Dump completed on 2026-09-05  6:45:28
