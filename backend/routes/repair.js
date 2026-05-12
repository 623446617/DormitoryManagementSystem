const express = require('express');
const router = express.Router();
const db = require('../config/database');
const { authenticateToken, checkRole } = require('./auth');

router.get('/repairs', authenticateToken, (req, res) => {
  const { status, building_id, room_id, reporter_id } = req.query;
  let sql = `
    SELECT rep.*, 
      r.room_number, b.name as building_name,
      u1.name as reporter_name,
      u2.name as handler_name
    FROM repairs rep
    LEFT JOIN rooms r ON rep.room_id = r.id
    LEFT JOIN buildings b ON r.building_id = b.id
    LEFT JOIN users u1 ON rep.reporter_id = u1.id
    LEFT JOIN users u2 ON rep.handler_id = u2.id
    WHERE 1=1
  `;
  const params = [];
  
  if (status) {
    sql += ' AND rep.status = ?';
    params.push(status);
  }
  if (building_id) {
    sql += ' AND r.building_id = ?';
    params.push(building_id);
  }
  if (room_id) {
    sql += ' AND rep.room_id = ?';
    params.push(room_id);
  }
  if (reporter_id) {
    sql += ' AND rep.reporter_id = ?';
    params.push(reporter_id);
  }
  
  sql += ' ORDER BY rep.created_at DESC';
  
  const repairs = db.prepare(sql).all(...params);
  res.json(repairs);
});

router.get('/repairs/:id', authenticateToken, (req, res) => {
  const repair = db.prepare(`
    SELECT rep.*, 
      r.room_number, b.name as building_name,
      u1.name as reporter_name,
      u2.name as handler_name
    FROM repairs rep
    LEFT JOIN rooms r ON rep.room_id = r.id
    LEFT JOIN buildings b ON r.building_id = b.id
    LEFT JOIN users u1 ON rep.reporter_id = u1.id
    LEFT JOIN users u2 ON rep.handler_id = u2.id
    WHERE rep.id = ?
  `).get(req.params.id);
  
  if (!repair) {
    return res.status(404).json({ message: '报修记录不存在' });
  }
  res.json(repair);
});

router.post('/repairs', authenticateToken, (req, res) => {
  const { room_id, item_name, description } = req.body;
  
  if (!room_id || !item_name) {
    return res.status(400).json({ message: '必填字段不能为空' });
  }
  
  const result = db.prepare(`
    INSERT INTO repairs (room_id, reporter_id, item_name, description, status)
    VALUES (?, ?, ?, ?, 'pending')
  `).run(room_id, req.user.id, item_name, description || null);
  
  res.json({ id: result.lastInsertRowid, message: '报修成功' });
});

router.put('/repairs/:id', authenticateToken, checkRole('admin', 'manager'), (req, res) => {
  const { id } = req.params;
  const { status, handle_remark } = req.body;
  
  if (!status) {
    return res.status(400).json({ message: '状态不能为空' });
  }
  
  db.prepare(`
    UPDATE repairs 
    SET status = ?, handler_id = ?, handle_time = datetime('now', 'localtime'), handle_remark = ?
    WHERE id = ?
  `).run(status, req.user.id, handle_remark || null, id);
  
  res.json({ message: '处理成功' });
});

router.delete('/repairs/:id', authenticateToken, checkRole('admin'), (req, res) => {
  const repair = db.prepare('SELECT status FROM repairs WHERE id = ?').get(req.params.id);
  
  if (repair && repair.status === 'processing') {
    return res.status(400).json({ message: '处理中的报修不能删除' });
  }
  
  db.prepare('DELETE FROM repairs WHERE id = ?').run(req.params.id);
  res.json({ message: '删除成功' });
});

router.get('/statistics', authenticateToken, (req, res) => {
  const { building_id, start_date, end_date } = req.query;
  
  let sql = `
    SELECT 
      COUNT(*) as total_count,
      SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) as pending_count,
      SUM(CASE WHEN status = 'processing' THEN 1 ELSE 0 END) as processing_count,
      SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) as completed_count,
      SUM(CASE WHEN status = 'rejected' THEN 1 ELSE 0 END) as rejected_count
    FROM repairs rep
    LEFT JOIN rooms r ON rep.room_id = r.id
    WHERE 1=1
  `;
  const params = [];
  
  if (building_id) {
    sql += ' AND r.building_id = ?';
    params.push(building_id);
  }
  if (start_date) {
    sql += ' AND rep.created_at >= ?';
    params.push(start_date);
  }
  if (end_date) {
    sql += ' AND rep.created_at <= ?';
    params.push(end_date);
  }
  
  const stats = db.prepare(sql).get(...params);
  res.json(stats);
});

module.exports = router;
