const express = require('express');
const router = express.Router();
const db = require('../config/database');
const { authenticateToken, checkRole } = require('./auth');

router.get('/inspections', authenticateToken, (req, res) => {
  const { building_id, room_id, start_date, end_date } = req.query;
  let sql = `
    SELECT hi.*, r.room_number, b.name as building_name, u.name as inspector_name
    FROM hygiene_inspections hi
    LEFT JOIN rooms r ON hi.room_id = r.id
    LEFT JOIN buildings b ON r.building_id = b.id
    LEFT JOIN users u ON hi.inspector_id = u.id
    WHERE 1=1
  `;
  const params = [];
  
  if (building_id) {
    sql += ' AND r.building_id = ?';
    params.push(building_id);
  }
  if (room_id) {
    sql += ' AND hi.room_id = ?';
    params.push(room_id);
  }
  if (start_date) {
    sql += ' AND hi.inspection_date >= ?';
    params.push(start_date);
  }
  if (end_date) {
    sql += ' AND hi.inspection_date <= ?';
    params.push(end_date);
  }
  
  sql += ' ORDER BY hi.inspection_date DESC, hi.id DESC';
  
  const inspections = db.prepare(sql).all(...params);
  res.json(inspections);
});

router.get('/inspections/:id', authenticateToken, (req, res) => {
  const inspection = db.prepare(`
    SELECT hi.*, r.room_number, b.name as building_name, u.name as inspector_name
    FROM hygiene_inspections hi
    LEFT JOIN rooms r ON hi.room_id = r.id
    LEFT JOIN buildings b ON r.building_id = b.id
    LEFT JOIN users u ON hi.inspector_id = u.id
    WHERE hi.id = ?
  `).get(req.params.id);
  
  if (!inspection) {
    return res.status(404).json({ message: '记录不存在' });
  }
  res.json(inspection);
});

router.post('/inspections', authenticateToken, checkRole('admin', 'manager'), (req, res) => {
  const { room_id, inspection_date, score, items, remark } = req.body;
  
  if (!room_id || !inspection_date || score === undefined) {
    return res.status(400).json({ message: '必填字段不能为空' });
  }
  
  const result = db.prepare(`
    INSERT INTO hygiene_inspections (room_id, inspector_id, inspection_date, score, items, remark)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(room_id, req.user.id, inspection_date, score, items || null, remark || null);
  
  res.json({ id: result.lastInsertRowid, message: '添加成功' });
});

router.put('/inspections/:id', authenticateToken, checkRole('admin', 'manager'), (req, res) => {
  const { id } = req.params;
  const { inspection_date, score, items, remark } = req.body;
  
  db.prepare(`
    UPDATE hygiene_inspections 
    SET inspection_date = ?, score = ?, items = ?, remark = ?
    WHERE id = ?
  `).run(inspection_date, score, items || null, remark || null, id);
  
  res.json({ message: '更新成功' });
});

router.delete('/inspections/:id', authenticateToken, checkRole('admin'), (req, res) => {
  db.prepare('DELETE FROM hygiene_inspections WHERE id = ?').run(req.params.id);
  res.json({ message: '删除成功' });
});

router.get('/ranking', authenticateToken, (req, res) => {
  const { building_id, start_date, end_date, limit } = req.query;
  
  let sql = `
    SELECT 
      r.id as room_id, r.room_number, b.name as building_name,
      COUNT(*) as inspection_count,
      AVG(hi.score) as avg_score,
      MIN(hi.score) as min_score,
      MAX(hi.score) as max_score
    FROM hygiene_inspections hi
    LEFT JOIN rooms r ON hi.room_id = r.id
    LEFT JOIN buildings b ON r.building_id = b.id
    WHERE 1=1
  `;
  const params = [];
  
  if (building_id) {
    sql += ' AND r.building_id = ?';
    params.push(building_id);
  }
  if (start_date) {
    sql += ' AND hi.inspection_date >= ?';
    params.push(start_date);
  }
  if (end_date) {
    sql += ' AND hi.inspection_date <= ?';
    params.push(end_date);
  }
  
  sql += ' GROUP BY r.id ORDER BY avg_score DESC';
  
  if (limit) {
    sql += ' LIMIT ?';
    params.push(parseInt(limit));
  }
  
  const ranking = db.prepare(sql).all(...params);
  res.json(ranking);
});

router.get('/statistics', authenticateToken, (req, res) => {
  const { building_id, start_date, end_date } = req.query;
  
  let sql = `
    SELECT 
      COUNT(*) as total_inspections,
      AVG(score) as avg_score,
      MIN(score) as min_score,
      MAX(score) as max_score,
      SUM(CASE WHEN score >= 90 THEN 1 ELSE 0 END) as excellent_count,
      SUM(CASE WHEN score >= 60 AND score < 90 THEN 1 ELSE 0 END) as good_count,
      SUM(CASE WHEN score < 60 THEN 1 ELSE 0 END) as poor_count
    FROM hygiene_inspections hi
    LEFT JOIN rooms r ON hi.room_id = r.id
    WHERE 1=1
  `;
  const params = [];
  
  if (building_id) {
    sql += ' AND r.building_id = ?';
    params.push(building_id);
  }
  if (start_date) {
    sql += ' AND hi.inspection_date >= ?';
    params.push(start_date);
  }
  if (end_date) {
    sql += ' AND hi.inspection_date <= ?';
    params.push(end_date);
  }
  
  const stats = db.prepare(sql).get(...params);
  res.json(stats);
});

module.exports = router;
