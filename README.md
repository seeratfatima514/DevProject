# Mobile Bio Lab
A web application for managing biological samples, lab reservations, and protocols.

## Setup Instructions

1. **Install MySQL Workbench 8.0 CE**:
   - Download and install MySQL Workbench 8.0 Community Edition from [https://dev.mysql.com/downloads/workbench/](https://dev.mysql.com/downloads/workbench/).
   - Make sure MySQL server is installed and running on your system (you can install MySQL Community Server separately if needed).

2. **Create Database**:
   - Open MySQL Workbench.
   - Connect to your local MySQL server (usually `root` user with no password or your configured credentials).
   - Run the following SQL command to create the database:
     ```sql
     CREATE DATABASE mobile_bio_lab;

3. **env.local**
SMTP_USER=youremail@gmail.com
SMTP_PASS=get_app_password
JWT_SECRET=your_jwt_secret_key

4. **test-gmail.js** 
 replace youremail@gmail.com

5. **Install Dependencies**:
   ```bash  
   npm install
   
6. **Run the Application**
   npm run dev
