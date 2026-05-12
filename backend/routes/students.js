const express = require('express');
const router = express.Router();
const db = require('../config/database');
const { authenticateToken, checkRole } = require('./auth');

router.get('/students', authenticateToken, (req, res) => {
  const { status, keyword, department } = req.query;
  let sql = `
    SELECT s.*, 
      bed.id as bed_id, bed.bed_number, 
      r.room_number, r.id as room_id,
      b.name as building_name
    FROM students s
    LEFT JOIN beds bed ON s.id = bed.student_id
    LEFT JOIN rooms r ON bed.room_id = r.id
    LEFT JOIN buildings b ON r.building_id = b.id
    WHERE 1=1
  `;
  const params = [];
  
  if (status) {
    sql += ' AND s.status = ?';
    params.push(status);
  }
  if (keyword) {
    sql += ' AND (s.student_no LIKE ? OR s.name LIKE ?)';
    params.push(`%${keyword}%`, `%${keyword}%`);
  }
  if (department) {
    sql += ' AND s.department = ?';
    params.push(department);
  }
  
  sql += ' ORDER BY s.id';
  
  const students = db.prepare(sql).all(...params);
  res.json(students);
});

router.get('/students/:id', authenticateToken, (req, res) => {
  const student = db.prepare('SELECT * FROM students WHERE id = ?').get(req.params.id);
  
  if (!student) {
    return res.status(404).json({ message: '学生不存在' });
  }
  
  const bed = db.prepare(`
    SELECT bed.*, r.room_number, r.id as room_id, b.name as building_name
    FROM beds bed
    LEFT JOIN rooms r ON bed.room_id = r.id
    LEFT JOIN buildings b ON r.building_id = b.id
    WHERE bed.student_id = ?
  `).get(req.params.id);
  
  const records = db.prepare(`
    SELECT cir.*, r.room_number, b.name as building_name
    FROM check_in_records cir
    LEFT JOIN beds bed ON cir.bed_id = bed.id
    LEFT JOIN rooms r ON bed.room_id = r.id
    LEFT JOIN buildings b ON r.building_id = b.id
    WHERE cir.student_id = ?
    ORDER BY cir.check_in_time DESC
  `).all(req.params.id);
  
  res.json({ ...student, bed, records });
});

router.post('/students', authenticateToken, checkRole('admin', 'manager'), (req, res) => {
  const { student_no, name, gender, class_name, department, phone, email } = req.body;
  
  if (!student_no || !name || !gender) {
    return res.status(400).json({ message: '必填字段不能为空' });
  }
  
  try {
    const result = db.prepare(`
      INSERT INTO students (student_no, name, gender, class_name, department, phone, email, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, 'not_checked_in')
    `).run(student_no, name, gender, class_name, department, phone, email);
    res.json({ id: result.lastInsertRowid, message: '创建成功' });
  } catch (err) {
    res.status(400).json({ message: '学号已存在' });
  }
});

router.put('/students/:id', authenticateToken, checkRole('admin', 'manager'), (req, res) => {
  const { id } = req.params;
  const { student_no, name, gender, class_name, department, phone, email } = req.body;
  
  try {
    db.prepare(`
      UPDATE students SET student_no = ?, name = ?, gender = ?, class_name = ?, department = ?, phone = ?, email = ?
      WHERE id = ?
    `).run(student_no, name, gender, class_name, department, phone, email, id);
    res.json({ message: '更新成功' });
  } catch (err) {
    res.status(400).json({ message: '更新失败' });
  }
});

router.delete('/students/:id', authenticateToken, checkRole('admin'), (req, res) => {
  const { id } = req.params;
  
  const student = db.prepare('SELECT status FROM students WHERE id = ?').get(id);
  if (student && student.status === 'checked_in') {
    return res.status(400).json({ message: '该学生已入住，请先退宿' });
  }
  
  db.prepare('UPDATE beds SET status = "empty", student_id = NULL WHERE student_id = ?').run(id);
  db.prepare('DELETE FROM users WHERE student_id = ?').run(id);
  db.prepare('DELETE FROM students WHERE id = ?').run(id);
  res.json({ message: '删除成功' });
});

router.post('/check-in', authenticateToken, checkRole('admin', 'manager'), (req, res) => {
  const { student_id, bed_id, remark } = req.body;
  
  const student = db.prepare('SELECT * FROM students WHERE id = ?').get(student_id);
  if (!student) {
    return res.status(404).json({ message: '学生不存在' });
  }
  if (student.status === 'checked_in') {
    return res.status(400).json({ message: '该学生已入住' });
  }
  
  const bed = db.prepare('SELECT * FROM beds WHERE id = ?').get(bed_id);
  if (!bed) {
    return res.status(404).json({ message: '床位不存在' });
  }
  if (bed.status === 'occupied') {
    return res.status(400).json({ message: '该床位已被占用' });
  }
  
  const room = db.prepare('SELECT * FROM rooms WHERE id = ?').get(bed.room_id);
  if (room.current_count >= room.capacity) {
    return res.status(400).json({ message: '该房间已满' });
  }
  
  const transaction = db.transaction(() => {
    db.prepare('UPDATE students SET status = "checked_in" WHERE id = ?').run(student_id);
    db.prepare('UPDATE beds SET status = "occupied", student_id = ? WHERE id = ?').run(student_id, bed_id);
    db.prepare('UPDATE rooms SET current_count = current_count + 1 WHERE id = ?').run(bed.room_id);
    
    const newCount = db.prepare('SELECT current_count, capacity FROM rooms WHERE id = ?').get(bed.room_id);
    if (newCount.current_count >= newCount.capacity) {
      db.prepare('UPDATE rooms SET status = "full" WHERE id = ?').run(bed.room_id);
    }
    
    db.prepare(`
      INSERT INTO check_in_records (student_id, bed_id, type, remark)
      VALUES (?, ?, 'check_in', ?)
    `).run(student_id, bed_id, remark || null);
  });
  
  transaction();
  res.json({ message: '入住成功' });
});

router.post('/change-room', authenticateToken, checkRole('admin', 'manager'), (req, res) => {
  const { student_id, new_bed_id, remark } = req.body;
  
  const student = db.prepare('SELECT * FROM students WHERE id = ?').get(student_id);
  if (!student || student.status !== 'checked_in') {
    return res.status(400).json({ message: '该学生未入住' });
  }
  
  const oldBed = db.prepare('SELECT * FROM beds WHERE student_id = ?').get(student_id);
  if (!oldBed) {
    return res.status(400).json({ message: '未找到原床位' });
  }
  
  const newBed = db.prepare('SELECT * FROM beds WHERE id = ?').get(new_bed_id);
  if (!newBed || newBed.status === 'occupied') {
    return res.status(400).json({ message: '新床位不可用' });
  }
  
  const transaction = db.transaction(() => {
    db.prepare('UPDATE beds SET status = "empty", student_id = NULL WHERE id = ?').run(oldBed.id);
    db.prepare('UPDATE rooms SET current_count = current_count - 1, status = "available" WHERE id = ?').run(oldBed.room_id);
    
    db.prepare('UPDATE beds SET status = "occupied", student_id = ? WHERE id = ?').run(student_id, new_bed_id);
    db.prepare('UPDATE rooms SET current_count = current_count + 1 WHERE id = ?').run(newBed.room_id);
    
    const newRoom = db.prepare('SELECT current_count, capacity FROM rooms WHERE id = ?').get(newBed.room_id);
    if (newRoom.current_count >= newRoom.capacity) {
      db.prepare('UPDATE rooms SET status = "full" WHERE id = ?').run(newBed.room_id);
    }
    
    db.prepare(`
      INSERT INTO check_in_records (student_id, bed_id, type, remark)
      VALUES (?, ?, 'change', ?)
    `).run(student_id, new_bed_id, remark || null);
  });
  
  transaction();
  res.json({ message: '调宿成功' });
});

router.post('/check-out', authenticateToken, checkRole('admin', 'manager'), (req, res) => {
  const { student_id, remark } = req.body;
  
  const student = db.prepare('SELECT * FROM students WHERE id = ?').get(student_id);
  if (!student || student.status !== 'checked_in') {
    return res.status(400).json({ message: '该学生未入住' });
  }
  
  const bed = db.prepare('SELECT * FROM beds WHERE student_id = ?').get(student_id);
  if (!bed) {
    return res.status(400).json({ message: '未找到床位' });
  }
  
  const transaction = db.transaction(() => {
    db.prepare('UPDATE students SET status = "checked_out" WHERE id = ?').run(student_id);
    db.prepare('UPDATE beds SET status = "empty", student_id = NULL WHERE id = ?').run(bed.id);
    db.prepare('UPDATE rooms SET current_count = current_count - 1, status = "available" WHERE id = ?').run(bed.room_id);
    
    db.prepare(`
      INSERT INTO check_in_records (student_id, bed_id, type, remark, check_out_time)
      VALUES (?, ?, 'check_out', ?, datetime('now', 'localtime'))
    `).run(student_id, bed.id, remark || null);
  });
  
  transaction();
  res.json({ message: '退宿成功' });
});

router.get('/check-in-records', authenticateToken, (req, res) => {
  const { student_id, type } = req.query;
  let sql = `
    SELECT cir.*, s.name as student_name, s.student_no,
      r.room_number, b.name as building_name, bed.bed_number
    FROM check_in_records cir
    LEFT JOIN students s ON cir.student_id = s.id
    LEFT JOIN beds bed ON cir.bed_id = bed.id
    LEFT JOIN rooms r ON bed.room_id = r.id
    LEFT JOIN buildings b ON r.building_id = b.id
    WHERE 1=1
  `;
  const params = [];
  
  if (student_id) {
    sql += ' AND cir.student_id = ?';
    params.push(student_id);
  }
  if (type) {
    sql += ' AND cir.type = ?';
    params.push(type);
  }
  
  sql += ' ORDER BY cir.check_in_time DESC';
  
  const records = db.prepare(sql).all(...params);
  res.json(records);
});

module.exports = router;
