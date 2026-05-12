const express = require('express');
const router = express.Router();
const db = require('../config/database');
const { authenticateToken, checkRole } = require('./auth');

router.get('/violations', authenticateToken, (req, res) => {
  const { student_id, room_id, building_id, violation_type } = req.query;
  let sql = `
    SELECT v.*, 
      s.name as student_name, s.student_no,
      r.room_number, b.name as building_name,
      u.name as handler_name
    FROM violations v
    LEFT JOIN students s ON v.student_id = s.id
    LEFT JOIN rooms r ON v.room_id = r.id
    LEFT JOIN buildings b ON r.building_id = b.id
    LEFT JOIN users u ON v.handler_id = u.id
    WHERE 1=1
  `;
  const params = [];
  
  if (student_id) {
    sql += ' AND v.student_id = ?';
    params.push(student_id);
  }
  if (room_id) {
    sql += ' AND v.room_id = ?';
    params.push(room_id);
  }
  if (building_id) {
    sql += ' AND r.building_id = ?';
    params.push(building_id);
  }
  if (violation_type) {
    sql += ' AND v.violation_type = ?';
    params.push(violation_type);
  }
  
  sql += ' ORDER BY v.handle_time DESC';
  
  const violations = db.prepare(sql).all(...params);
  res.json(violations);
});

router.get('/violations/:id', authenticateToken, (req, res) => {
  const violation = db.prepare(`
    SELECT v.*, 
      s.name as student_name, s.student_no,
      r.room_number, b.name as building_name,
      u.name as handler_name
    FROM violations v
    LEFT JOIN students s ON v.student_id = s.id
    LEFT JOIN rooms r ON v.room_id = r.id
    LEFT JOIN buildings b ON r.building_id = b.id
    LEFT JOIN users u ON v.handler_id = u.id
    WHERE v.id = ?
  `).get(req.params.id);
  
  if (!violation) {
    return res.status(404).json({ message: '违纪记录不存在' });
  }
  res.json(violation);
});

router.post('/violations', authenticateToken, checkRole('admin', 'manager'), (req, res) => {
  const { student_id, room_id, violation_type, description, punishment, remark } = req.body;
  
  if (!student_id || !room_id || !violation_type) {
    return res.status(400).json({ message: '必填字段不能为空' });
  }
  
  const result = db.prepare(`
    INSERT INTO violations (student_id, room_id, violation_type, description, handler_id, punishment, remark)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(student_id, room_id, violation_type, description || null, req.user.id, punishment || null, remark || null);
  
  res.json({ id: result.lastInsertRowid, message: '登记成功' });
});

router.put('/violations/:id', authenticateToken, checkRole('admin', 'manager'), (req, res) => {
  const { id } = req.params;
  const { violation_type, description, punishment, remark } = req.body;
  
  db.prepare(`
    UPDATE violations 
    SET violation_type = ?, description = ?, punishment = ?, remark = ?
    WHERE id = ?
  `).run(violation_type, description || null, punishment || null, remark || null, id);
  
  res.json({ message: '更新成功' });
});

router.delete('/violations/:id', authenticateToken, checkRole('admin'), (req, res) => {
  db.prepare('DELETE FROM violations WHERE id = ?').run(req.params.id);
  res.json({ message: '删除成功' });
});

router.get('/types', authenticateToken, (req, res) => {
  const types = db.prepare(`
    SELECT violation_type, COUNT(*) as count
    FROM violations
    GROUP BY violation_type
    ORDER BY count DESC
  `).all();
  res.json(types);
});

router.get('/statistics', authenticateToken, (req, res) => {
  const { building_id, start_date, end_date } = req.query;
  
  let sql = `
    SELECT 
      COUNT(*) as total_count,
      COUNT(DISTINCT student_id) as student_count,
      COUNT(DISTINCT room_id) as room_count
    FROM violations v
    LEFT JOIN rooms r ON v.room_id = r.id
    WHERE 1=1
  `;
  const params = [];
  
  if (building_id) {
    sql += ' AND r.building_id = ?';
    params.push(building_id);
  }
  if (start_date) {
    sql += ' AND v.handle_time >= ?';
    params.push(start_date);
  }
  if (end_date) {
    sql += ' AND v.handle_time <= ?';
    params.push(end_date);
  }
  
  const stats = db.prepare(sql).get(...params);
  res.json(stats);
});

module.exports = router;
