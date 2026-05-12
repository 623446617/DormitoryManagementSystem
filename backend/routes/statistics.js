const express = require('express');
const router = express.Router();
const db = require('../config/database');
const { authenticateToken, checkRole } = require('./auth');

router.get('/overview', authenticateToken, (req, res) => {
  const buildingCount = db.prepare('SELECT COUNT(*) as count FROM buildings').get();
  const roomCount = db.prepare('SELECT COUNT(*) as count FROM rooms').get();
  const fullRoomCount = db.prepare('SELECT COUNT(*) as count FROM rooms WHERE status = "full"').get();
  const studentCount = db.prepare('SELECT COUNT(*) as count FROM students').get();
  const checkedInCount = db.prepare('SELECT COUNT(*) as count FROM students WHERE status = "checked_in"').get();
  const pendingRepairs = db.prepare('SELECT COUNT(*) as count FROM repairs WHERE status = "pending"').get();
  const currentVisitors = db.prepare('SELECT COUNT(*) as count FROM visitors WHERE leave_time IS NULL').get();
  
  res.json({
    building_count: buildingCount.count,
    room_count: roomCount.count,
    full_room_count: fullRoomCount.count,
    student_count: studentCount.count,
    checked_in_count: checkedInCount.count,
    pending_repairs: pendingRepairs.count,
    current_visitors: currentVisitors.count
  });
});

router.get('/accommodation', authenticateToken, (req, res) => {
  const { building_id } = req.query;
  
  let sql = `
    SELECT 
      b.id, b.name,
      COUNT(r.id) as total_rooms,
      SUM(r.current_count) as occupied_beds,
      SUM(r.capacity) as total_beds
    FROM buildings b
    LEFT JOIN rooms r ON b.id = r.building_id
    WHERE 1=1
  `;
  const params = [];
  
  if (building_id) {
    sql += ' AND b.id = ?';
    params.push(building_id);
  }
  
  sql += ' GROUP BY b.id ORDER BY b.id';
  
  const stats = db.prepare(sql).all(...params);
  res.json(stats);
});

router.get('/department', authenticateToken, (req, res) => {
  const stats = db.prepare(`
    SELECT 
      department,
      COUNT(*) as total_count,
      SUM(CASE WHEN status = 'checked_in' THEN 1 ELSE 0 END) as checked_in_count,
      SUM(CASE WHEN status = 'not_checked_in' THEN 1 ELSE 0 END) as not_checked_in_count,
      SUM(CASE WHEN status = 'checked_out' THEN 1 ELSE 0 END) as checked_out_count
    FROM students
    WHERE department IS NOT NULL
    GROUP BY department
    ORDER BY total_count DESC
  `).all();
  res.json(stats);
});

router.get('/gender', authenticateToken, (req, res) => {
  const stats = db.prepare(`
    SELECT 
      gender,
      COUNT(*) as total_count,
      SUM(CASE WHEN status = 'checked_in' THEN 1 ELSE 0 END) as checked_in_count
    FROM students
    GROUP BY gender
  `).all();
  res.json(stats);
});

router.get('/hygiene-report', authenticateToken, (req, res) => {
  const { building_id, start_date, end_date } = req.query;
  
  let sql = `
    SELECT 
      b.name as building_name,
      r.room_number,
      COUNT(*) as inspection_count,
      ROUND(AVG(hi.score), 2) as avg_score,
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
  
  const report = db.prepare(sql).all(...params);
  res.json(report);
});

router.get('/repair-report', authenticateToken, (req, res) => {
  const { building_id, start_date, end_date } = req.query;
  
  let sql = `
    SELECT 
      b.name as building_name,
      r.room_number,
      COUNT(*) as total_count,
      SUM(CASE WHEN rep.status = 'pending' THEN 1 ELSE 0 END) as pending_count,
      SUM(CASE WHEN rep.status = 'processing' THEN 1 ELSE 0 END) as processing_count,
      SUM(CASE WHEN rep.status = 'completed' THEN 1 ELSE 0 END) as completed_count
    FROM repairs rep
    LEFT JOIN rooms r ON rep.room_id = r.id
    LEFT JOIN buildings b ON r.building_id = b.id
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
  
  sql += ' GROUP BY r.id ORDER BY total_count DESC';
  
  const report = db.prepare(sql).all(...params);
  res.json(report);
});

router.get('/export-students', authenticateToken, checkRole('admin', 'manager'), (req, res) => {
  const students = db.prepare(`
    SELECT 
      s.student_no, s.name, s.gender, s.class_name, s.department, s.phone, s.status,
      r.room_number, b.name as building_name
    FROM students s
    LEFT JOIN beds bed ON s.id = bed.student_id
    LEFT JOIN rooms r ON bed.room_id = r.id
    LEFT JOIN buildings b ON r.building_id = b.id
    ORDER BY s.id
  `).all();
  
  res.json(students);
});

router.get('/export-hygiene', authenticateToken, checkRole('admin', 'manager'), (req, res) => {
  const { start_date, end_date } = req.query;
  
  let sql = `
    SELECT 
      b.name as building_name, r.room_number,
      hi.inspection_date, hi.score, hi.items, hi.remark,
      u.name as inspector_name
    FROM hygiene_inspections hi
    LEFT JOIN rooms r ON hi.room_id = r.id
    LEFT JOIN buildings b ON r.building_id = b.id
    LEFT JOIN users u ON hi.inspector_id = u.id
    WHERE 1=1
  `;
  const params = [];
  
  if (start_date) {
    sql += ' AND hi.inspection_date >= ?';
    params.push(start_date);
  }
  if (end_date) {
    sql += ' AND hi.inspection_date <= ?';
    params.push(end_date);
  }
  
  sql += ' ORDER BY hi.inspection_date DESC';
  
  const data = db.prepare(sql).all(...params);
  res.json(data);
});

router.get('/export-repairs', authenticateToken, checkRole('admin', 'manager'), (req, res) => {
  const { start_date, end_date } = req.query;
  
  let sql = `
    SELECT 
      b.name as building_name, r.room_number,
      rep.item_name, rep.description, rep.status,
      rep.created_at, rep.handle_time, rep.handle_remark,
      u1.name as reporter_name, u2.name as handler_name
    FROM repairs rep
    LEFT JOIN rooms r ON rep.room_id = r.id
    LEFT JOIN buildings b ON r.building_id = b.id
    LEFT JOIN users u1 ON rep.reporter_id = u1.id
    LEFT JOIN users u2 ON rep.handler_id = u2.id
    WHERE 1=1
  `;
  const params = [];
  
  if (start_date) {
    sql += ' AND rep.created_at >= ?';
    params.push(start_date);
  }
  if (end_date) {
    sql += ' AND rep.created_at <= ?';
    params.push(end_date);
  }
  
  sql += ' ORDER BY rep.created_at DESC';
  
  const data = db.prepare(sql).all(...params);
  res.json(data);
});

module.exports = router;
