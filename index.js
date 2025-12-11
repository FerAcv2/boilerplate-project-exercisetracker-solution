const express = require('express')
const app = express()
const cors = require('cors')
require('dotenv').config()
const mongoose = require('mongoose');

const User = require('./models/User'); 
const Exercise = require('./models/Exercise'); 

const uri = process.env.MONGO_URI;

mongoose.connect(uri)
  .then(() => {
    console.log("Conexión a MongoDB Atlas exitosa!");
    
    const listener = app.listen(process.env.PORT || 3000, () => {
      console.log('Your app is listening on port ' + listener.address().port)
    })
    
  })
  .catch((err) => {
    console.error("Error al conectar a MongoDB:", err.message);
  });


app.use(cors())
app.use(express.urlencoded({ extended: true })); 
app.use(express.json()); 

app.use(express.static('public'))
app.get('/', (req, res) => {
  res.sendFile(__dirname + '/views/index.html')
});

app.post('/api/users', async (req, res) => {
  const { username } = req.body;

  if (!username) {
      return res.status(400).json({ error: 'Username is required' });
  }

  try {
    const newUser = new User({ username });
    const savedUser = await newUser.save();

    res.json({
      username: savedUser.username,
      _id: savedUser._id.toString() 
    });
  } catch (err) {
    if (err.code === 11000) { 
      return res.status(400).json({ error: 'Username already taken' });
    }
    res.status(500).json({ error: 'Server error creating user' });
  }
});

app.get('/api/users', async (req, res) => {
    try {
        const users = await User.find().select('_id username'); 
        
      
        const formattedUsers = users.map(user => ({
            username: user.username,
            _id: user._id.toString()
        }));
        
        res.json(formattedUsers);
    } catch (err) {
        res.status(500).json({ error: 'Server error retrieving users' });
    }
});

app.post('/api/users/:_id/exercises', async (req, res) => {
  const userId = req.params._id;
  const { description, duration: durationStr, date } = req.body; 
  const duration = parseInt(durationStr);

  if (!description || !duration || isNaN(duration)) {
      return res.status(400).json({ error: 'Description and valid duration are required' });
  }

  try {
    const user = await User.findById(userId);
    if (!user) {
      return res.json({ error: 'User not found' });
    }

    const exerciseDate = date ? new Date(date) : new Date();

    const newExercise = new Exercise({
      userId: userId,
      description: description,
      duration: duration,
      date: exerciseDate
    });
    const savedExercise = await newExercise.save();

    res.json({
      _id: user._id.toString(), 
      username: user.username,
      date: savedExercise.date.toDateString(),
      duration: savedExercise.duration,
      description: savedExercise.description
    });

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error adding exercise' });
  }
});

app.get('/api/users/:_id/logs', async (req, res) => {
  const userId = req.params._id;
  const { from, to, limit } = req.query; 

  try {
    const user = await User.findById(userId);
    if (!user) {
      return res.json({ error: 'User not found' });
    }

    let dateFilter = {};
    
    if (from) {
      dateFilter['$gte'] = new Date(from); 
    }
    
    if (to) {
      dateFilter['$lte'] = new Date(to); 
    }

    let query = { userId: userId };
    if (from || to) {
      query.date = dateFilter; 
    }

    let exercisesQuery = Exercise.find(query).sort({ date: 'asc' });

    if (limit) {
      exercisesQuery = exercisesQuery.limit(parseInt(limit));
    }

    const exercises = await exercisesQuery.exec();
    const log = exercises.map(ex => ({
      description: ex.description,
      duration: ex.duration,
      date: ex.date.toDateString() 
    }));

    res.json({
      _id: user._id.toString(), 
      username: user.username,
      count: log.length,
      log: log
    });

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error retrieving exercise log' });
  }
});

app.use((req, res, next) => {
  return next({ status: 404, message: 'not found' })
})

app.use((err, req, res, next) => {
  let errCode, errMessage

  if (err.errors) {
    errCode = 400 
    errMessage = err.message
  } else {
    errCode = err.status || 500
    errMessage = err.message || 'Internal Server Error'
  }
  res.status(errCode).type('txt')
    .send(errMessage)
})