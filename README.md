# Once Project Backend API

Backend API for Once Project - A specialized project management platform for University of Malaya students.

## 🚀 Features

- **UM-Specific Authentication**: JWT-based auth with UM ID validation
- **Project Management**: Boards, tasks, and collaboration tools
- **Student-Centric**: Templates for course projects, FYP, club activities
- **SOS System**: Help request feature for stuck tasks
- **Real-time Collaboration**: Comments, mentions, and notifications

## 📋 Prerequisites

- Node.js >= 18.0.0
- MongoDB Atlas account (or local MongoDB)
- npm or yarn

## 🛠️ Installation

1. **Clone the repository**
```bash
git clone <repository-url>
cd once-project-backend
```

2. **Install dependencies**
```bash
npm install
```

3. **Configure environment variables**
```bash
cp .env.example .env
# Edit .env with your configuration
```

4. **Start the development server**
```bash
npm run dev
```

The API will be available at `http://localhost:5000`

## 🔧 Environment Variables

```env
NODE_ENV=development
PORT=5000

# MongoDB
MONGODB_URI=your_mongodb_connection_string

# JWT
JWT_SECRET=your_jwt_secret_key
JWT_EXPIRE=7d
JWT_REFRESH_SECRET=your_refresh_token_secret
JWT_REFRESH_EXPIRE=30d

# Email (Optional)
EMAIL_SERVICE=gmail
EMAIL_USER=your_email@gmail.com
EMAIL_PASS=your_app_password

# Cloudinary (Optional - for file uploads)
CLOUDINARY_CLOUD_NAME=your_cloud_name
CLOUDINARY_API_KEY=your_api_key
CLOUDINARY_API_SECRET=your_api_secret

# CORS
CORS_ORIGIN=http://localhost:3000,http://localhost:3001
```

## 📚 API Documentation

### Authentication Endpoints

#### Register User
```http
POST /api/auth/register
Content-Type: application/json

{
  "umId": "ABC123456",
  "email": "student@siswa.um.edu.my",
  "password": "securePassword123",
  "profile": {
    "firstName": "John",
    "lastName": "Doe",
    "faculty": "Faculty of Computer Science and Information Technology",
    "course": "Computer Science",
    "yearOfStudy": 2
  }
}
```

#### Login
```http
POST /api/auth/login
Content-Type: application/json

{
  "identifier": "ABC123456", // or email
  "password": "securePassword123"
}
```

### Board Endpoints

#### Get All Boards
```http
GET /api/boards?page=1&limit=10&template=course-project
Authorization: Bearer {accessToken}
```

#### Create Board
```http
POST /api/boards
Authorization: Bearer {accessToken}
Content-Type: application/json

{
  "title": "Software Engineering Group Project",
  "description": "Final project for Software Engineering course",
  "template": "course-project",
  "isPublic": false
}
```

#### Get Board Details
```http
GET /api/boards/:id
Authorization: Bearer {accessToken}
```

### Task Endpoints

#### Create Task
```http
POST /api/tasks
Authorization: Bearer {accessToken}
Content-Type: application/json

{
  "title": "Complete literature review",
  "description": "Review 10 papers on cloud computing",
  "board": "board_id_here",
  "column": "To Do",
  "priority": "high",
  "dueDate": "2024-12-31",
  "assignees": ["user_id_1", "user_id_2"]
}
```

#### Activate SOS Flag
```http
POST /api/tasks/:id/sos
Authorization: Bearer {accessToken}
Content-Type: application/json

{
  "reason": "Stuck on data analysis methodology, need help"
}
```

### User Endpoints

#### Get User Profile
```http
GET /api/users/profile
Authorization: Bearer {accessToken}
```

#### Search Users
```http
GET /api/users/search?q=john&limit=10
Authorization: Bearer {accessToken}
```

#### Get Dashboard Data
```http
GET /api/users/dashboard
Authorization: Bearer {accessToken}
```

### Project Templates

#### Get Available Templates
```http
GET /api/projects/templates
Authorization: Bearer {accessToken}
```

## 🏗️ Project Structure

```
once-project-backend/
├── src/
│   ├── config/
│   │   └── database.js          # MongoDB connection
│   ├── middleware/
│   │   ├── auth.js              # Authentication middleware
│   │   └── errorHandler.js      # Global error handler
│   ├── models/
│   │   ├── User.js              # User model with UM ID
│   │   ├── Board.js             # Board model with templates
│   │   └── Task.js              # Task model with SOS feature
│   ├── routes/
│   │   ├── auth.js              # Authentication routes
│   │   ├── users.js             # User routes
│   │   ├── boards.js            # Board routes
│   │   ├── tasks.js             # Task routes
│   │   └── projects.js          # Project template routes
│   └── server.js                # Express app setup
├── .env                         # Environment variables
├── .gitignore                   # Git ignore file
├── package.json                 # Dependencies
└── README.md                    # Documentation
```

## 🧪 Testing

Run tests:
```bash
npm test
```

Run tests with coverage:
```bash
npm test -- --coverage
```

## 🔐 Security Features

- Helmet.js for HTTP header security
- Rate limiting to prevent abuse
- JWT token authentication
- Password hashing with bcrypt
- Input validation with express-validator
- CORS configuration
- MongoDB injection prevention

## 📦 Available Scripts

- `npm start` - Start production server
- `npm run dev` - Start development server with nodemon
- `npm test` - Run tests
- `npm run lint` - Check code style
- `npm run lint:fix` - Fix code style issues

## 🌟 UM-Specific Features

1. **UM ID Authentication**: Students can register and login with their UM ID
2. **Faculty Organization**: Users organized by UM faculties
3. **Project Templates**: Pre-configured templates for:
   - Course Projects
   - Club & Society Events
   - Personal Study Tracker
   - Final Year Projects (FYP)
4. **SOS System**: Request help on stuck tasks
5. **Collaboration**: Built for group work common in UM

## 🤝 Contributing

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/AmazingFeature`)
3. Commit your changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to the branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

## 📝 License

This project is licensed under the MIT License.

## 👥 Support

For support, email once2526@gmail.com or join our Telegram group.

## 🗺️ Roadmap

- [ ] Email notifications
- [ ] File upload with Cloudinary
- [ ] Real-time updates with WebSocket
- [ ] Mobile app API support
- [ ] Integration with UM Student Portal
- [ ] Analytics dashboard
- [ ] Export to PDF/Excel
