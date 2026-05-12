const express = require('express');
const router = express.Router();
const db = require('../config/database');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const JWT_SECRET = 'dormitory_secret_key_2024';

function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];
  
  if (!token) {
    return res.status(401).json({ message: '未登录' });
  }
  
  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) {
      return res.status(403).json({ message: 'token无效' });
    }
    req.user = user;
    next();
  });
}

function checkRole(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ message: '权限不足' });
    }
    next();
  };
}

router.post('/login', (req, res) => {
  const { username, password } = req.body;
  
  if (!username || !password) {
    return res.status(400).json({ message: '用户名和密码不能为空' });
  }
  
  const user = db.prepare('SELECT * FROM users WHERE username = ?').get(username);
  
  if (!user) {
    return res.status(401).json({ message: '用户名或密码错误' });
  }
  
  const isValidPassword = bcrypt.compareSync(password, user.password);
  if (!isValidPassword) {
    return res.status(401).json({ message: '用户名或密码错误' });
  }
  
  const token = jwt.sign(
    { id: user.id, username: user.username, role: user.role, name: user.name },
    JWT_SECRET,
    { expiresIn: '24h' }
  );
  
  res.json({
    token,
    user: {
      id: user.id,
      username: user.username,
      name: user.name,
      role: user.role
    }
  });
});

router.get('/me', authenticateToken, (req, res) => {
  const user = db.prepare('SELECT id, username, name, role, student_id FROM users WHERE id = ?').get(req.user.id);
  res.json(user);
});

router.get('/users', authenticateToken, checkRole('admin'), (req, res) => {
  const users = db.prepare(`
    SELECT u.id, u.username, u.name, u.role, u.created_at, u.student_id, s.student_no
    FROM users u
    LEFT JOIN students s ON u.student_id = s.id
    ORDER BY u.id
  `).all();
  res.json(users);
});

router.post('/users', authenticateToken, checkRole('admin'), (req, res) => {
  const { username, password, name, role, student_id } = req.body;
  
  if (!username || !password || !name || !role) {
    return res.status(400).json({ message: '必填字段不能为空' });
  }
  
  const hashedPassword = bcrypt.hashSync(password, 10);
  
  try {
    const result = db.prepare(`
      INSERT INTO users (username, password, name, role, student_id)
      VALUES (?, ?, ?, ?, ?)
    `).run(username, hashedPassword, name, role, student_id || null);
    res.json({ id: result.lastInsertRowid, message: '创建成功' });
  } catch (err) {
    res.status(400).json({ message: '用户名已存在' });
  }
});

router.put('/users/:id', authenticateToken, checkRole('admin'), (req, res) => {
  const { id } = req.params;
  const { username, password, name, role, student_id } = req.body;
  
  let sql, params;
  if (password) {
    const hashedPassword = bcrypt.hashSync(password, 10);
    sql = 'UPDATE users SET username = ?, password = ?, name = ?, role = ?, student_id = ? WHERE id = ?';
    params = [username, hashedPassword, name, role, student_id || null, id];
  } else {
    sql = 'UPDATE users SET username = ?, name = ?, role = ?, student_id = ? WHERE id = ?';
    params = [username, name, role, student_id || null, id];
  }
  
  try {
    db.prepare(sql).run(...params);
    res.json({ message: '更新成功' });
  } catch (err) {
    res.status(400).json({ message: '更新失败' });
  }
});

router.delete('/users/:id', authenticateToken, checkRole('admin'), (req, res) => {
  const { id } = req.params;
  db.prepare('DELETE FROM users WHERE id = ?').run(id);
  res.json({ message: '删除成功' });
});

router.put('/password', authenticateToken, (req, res) => {
  const { oldPassword, newPassword } = req.body;
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  
  if (!bcrypt.compareSync(oldPassword, user.password)) {
    return res.status(400).json({ message: '原密码错误' });
  }
  
  const hashedPassword = bcrypt.hashSync(newPassword, 10);
  db.prepare('UPDATE users SET password = ? WHERE id = ?').run(hashedPassword, req.user.id);
  res.json({ message: '密码修改成功' });
});

module.exports = { router, authenticateToken, checkRole, JWT_SECRET };
