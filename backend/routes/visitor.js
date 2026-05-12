const express = require('express');
const router = express.Router();
const db = require('../config/database');
const { authenticateToken, checkRole } = require('./auth');

router.get('/visitors', authenticateToken, (req, res) => {
  const { room_id, start_date, end_date, keyword } = req.query;
  let sql = `
    SELECT v.*, 
      r.room_number, b.name as building_name,
      s.name as target_student_name
    FROM visitors v
    LEFT JOIN rooms r ON v.target_room_id = r.id
    LEFT JOIN buildings b ON r.building_id = b.id
    LEFT JOIN students s ON v.target_student_id = s.id
    WHERE 1=1
  `;
  const params = [];
  
  if (room_id) {
    sql += ' AND v.target_room_id = ?';
    params.push(room_id);
  }
  if (start_date) {
    sql += ' AND v.visit_time >= ?';
    params.push(start_date);
  }
  if (end_date) {
    sql += ' AND v.visit_time <= ?';
    params.push(end_date);
  }
  if (keyword) {
    sql += ' AND (v.visitor_name LIKE ? OR v.visitor_phone LIKE ? OR v.visitor_id_card LIKE ?)';
    params.push(`%${keyword}%`, `%${keyword}%`, `%${keyword}%`);
  }
  
  sql += ' ORDER BY v.visit_time DESC';
  
  const visitors = db.prepare(sql).all(...params);
  res.json(visitors);
});

router.get('/visitors/:id', authenticateToken, (req, res) => {
  const visitor = db.prepare(`
    SELECT v.*, 
      r.room_number, b.name as building_name,
      s.name as target_student_name
    FROM visitors v
    LEFT JOIN rooms r ON v.target_room_id = r.id
    LEFT JOIN buildings b ON r.building_id = b.id
    LEFT JOIN students s ON v.target_student_id = s.id
    WHERE v.id = ?
  `).get(req.params.id);
  
  if (!visitor) {
    return res.status(404).json({ message: '访客记录不存在' });
  }
  res.json(visitor);
});

router.post('/visitors', authenticateToken, (req, res) => {
  const { visitor_name, visitor_phone, visitor_id_card, target_room_id, target_student_id, visit_time, purpose } = req.body;
  
  if (!visitor_name || !target_room_id || !visit_time) {
    return res.status(400).json({ message: '必填字段不能为空' });
  }
  
  const result = db.prepare(`
    INSERT INTO visitors (visitor_name, visitor_phone, visitor_id_card, target_room_id, target_student_id, visit_time, purpose)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(visitor_name, visitor_phone || null, visitor_id_card || null, target_room_id, target_student_id || null, visit_time, purpose || null);
  
  res.json({ id: result.lastInsertRowid, message: '登记成功' });
});

router.put('/visitors/:id', authenticateToken, (req, res) => {
  const { id } = req.params;
  const { leave_time } = req.body;
  
  db.prepare('UPDATE visitors SET leave_time = ? WHERE id = ?').run(leave_time, id);
  res.json({ message: '更新成功' });
});

router.post('/visitors/:id/leave', authenticateToken, (req, res) => {
  const { id } = req.params;
  
  db.prepare('UPDATE visitors SET leave_time = datetime("now", "localtime") WHERE id = ?').run(id);
  res.json({ message: '离访登记成功' });
});

router.delete('/visitors/:id', authenticateToken, checkRole('admin'), (req, res) => {
  db.prepare('DELETE FROM visitors WHERE id = ?').run(req.params.id);
  res.json({ message: '删除成功' });
});

router.get('/current', authenticateToken, (req, res) => {
  const visitors = db.prepare(`
    SELECT v.*, 
      r.room_number, b.name as building_name,
      s.name as target_student_name
    FROM visitors v
    LEFT JOIN rooms r ON v.target_room_id = r.id
    LEFT JOIN buildings b ON r.building_id = b.id
    LEFT JOIN students s ON v.target_student_id = s.id
    WHERE v.leave_time IS NULL
    ORDER BY v.visit_time DESC
  `).all();
  res.json(visitors);
});

module.exports = router;
