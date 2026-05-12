const express = require('express');
const cors = require('cors');
const path = require('path');
const { initDatabase } = require('./models/init');
const { router: authRouter } = require('./routes/auth');

const app = express();

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

initDatabase();

app.use('/api/auth', authRouter);
app.use('/api/buildings', require('./routes/buildings'));
app.use('/api/students', require('./routes/students'));
app.use('/api/hygiene', require('./routes/hygiene'));
app.use('/api/repairs', require('./routes/repair'));
app.use('/api/visitors', require('./routes/visitor'));
app.use('/api/violations', require('./routes/violation'));
app.use('/api/statistics', require('./routes/statistics'));

const frontendPath = process.env.NODE_ENV === 'production'
  ? path.join(__dirname, '../frontend')
  : path.join(__dirname, '../../frontend');

app.use(express.static(frontendPath));

app.get('*', (req, res) => {
  res.sendFile(path.join(frontendPath, 'index.html'));
});

app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ message: '服务器内部错误' });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, '0.0.0.0', () => {
  console.log(`Server running on port ${PORT}`);
});
