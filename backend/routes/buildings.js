const express = require('express');
const router = express.Router();
const db = require('../config/database');
const { authenticateToken, checkRole } = require('./auth');

router.get('/buildings', authenticateToken, (req, res) => {
  const buildings = db.prepare(`
    SELECT b.*, u.name as manager_name,
      (SELECT COUNT(*) FROM rooms r WHERE r.building_id = b.id) as room_count,
      (SELECT COUNT(*) FROM rooms r WHERE r.building_id = b.id AND r.status = 'full') as full_room_count
    FROM buildings b
    LEFT JOIN users u ON b.manager_id = u.id
    ORDER BY b.id
  `).all();
  res.json(buildings);
});

router.get('/buildings/:id', authenticateToken, (req, res) => {
  const building = db.prepare(`
    SELECT b.*, u.name as manager_name
    FROM buildings b
    LEFT JOIN users u ON b.manager_id = u.id
    WHERE b.id = ?
  `).get(req.params.id);
  
  if (!building) {
    return res.status(404).json({ message: '楼栋不存在' });
  }
  res.json(building);
});

router.post('/buildings', authenticateToken, checkRole('admin', 'manager'), (req, res) => {
  const { name, floors, rooms_per_floor, gender, manager_id } = req.body;
  
  if (!name || !floors || !rooms_per_floor) {
    return res.status(400).json({ message: '必填字段不能为空' });
  }
  
  const result = db.prepare(`
    INSERT INTO buildings (name, floors, rooms_per_floor, gender, manager_id)
    VALUES (?, ?, ?, ?, ?)
  `).run(name, floors, rooms_per_floor, gender || 'mixed', manager_id || null);
  
  res.json({ id: result.lastInsertRowid, message: '创建成功' });
});

router.put('/buildings/:id', authenticateToken, checkRole('admin', 'manager'), (req, res) => {
  const { id } = req.params;
  const { name, floors, rooms_per_floor, gender, manager_id } = req.body;
  
  db.prepare(`
    UPDATE buildings SET name = ?, floors = ?, rooms_per_floor = ?, gender = ?, manager_id = ?
    WHERE id = ?
  `).run(name, floors, rooms_per_floor, gender, manager_id || null, id);
  
  res.json({ message: '更新成功' });
});

router.delete('/buildings/:id', authenticateToken, checkRole('admin'), (req, res) => {
  const { id } = req.params;
  
  const roomCount = db.prepare('SELECT COUNT(*) as count FROM rooms WHERE building_id = ?').get(id);
  if (roomCount.count > 0) {
    return res.status(400).json({ message: '该楼栋下有房间，不能删除' });
  }
  
  db.prepare('DELETE FROM buildings WHERE id = ?').run(id);
  res.json({ message: '删除成功' });
});

router.get('/rooms', authenticateToken, (req, res) => {
  const { building_id, status, floor } = req.query;
  let sql = `
    SELECT r.*, b.name as building_name, b.gender as building_gender,
      (SELECT COUNT(*) FROM beds bed WHERE bed.room_id = r.id AND bed.status = 'occupied') as occupied_beds
    FROM rooms r
    LEFT JOIN buildings b ON r.building_id = b.id
    WHERE 1=1
  `;
  const params = [];
  
  if (building_id) {
    sql += ' AND r.building_id = ?';
    params.push(building_id);
  }
  if (status) {
    sql += ' AND r.status = ?';
    params.push(status);
  }
  if (floor) {
    sql += ' AND r.floor = ?';
    params.push(floor);
  }
  
  sql += ' ORDER BY r.building_id, r.floor, r.room_number';
  
  const rooms = db.prepare(sql).all(...params);
  res.json(rooms);
});

router.get('/rooms/:id', authenticateToken, (req, res) => {
  const room = db.prepare(`
    SELECT r.*, b.name as building_name
    FROM rooms r
    LEFT JOIN buildings b ON r.building_id = b.id
    WHERE r.id = ?
  `).get(req.params.id);
  
  if (!room) {
    return res.status(404).json({ message: '房间不存在' });
  }
  
  const beds = db.prepare(`
    SELECT bed.*, s.name as student_name, s.student_no
    FROM beds bed
    LEFT JOIN students s ON bed.student_id = s.id
    WHERE bed.room_id = ?
    ORDER BY bed.bed_number
  `).all(req.params.id);
  
  res.json({ ...room, beds });
});

router.post('/rooms', authenticateToken, checkRole('admin', 'manager'), (req, res) => {
  const { building_id, room_number, floor, capacity } = req.body;
  
  try {
    const result = db.prepare(`
      INSERT INTO rooms (building_id, room_number, floor, capacity, current_count, status)
      VALUES (?, ?, ?, ?, 0, 'available')
    `).run(building_id, room_number, floor, capacity || 4);
    
    const roomId = result.lastInsertRowid;
    for (let i = 1; i <= (capacity || 4); i++) {
      db.prepare('INSERT INTO beds (room_id, bed_number, status) VALUES (?, ?, "empty")').run(roomId, i);
    }
    
    res.json({ id: roomId, message: '创建成功' });
  } catch (err) {
    res.status(400).json({ message: '房间号已存在' });
  }
});

router.put('/rooms/:id', authenticateToken, checkRole('admin', 'manager'), (req, res) => {
  const { id } = req.params;
  const { status, capacity } = req.body;
  
  db.prepare('UPDATE rooms SET status = ?, capacity = ? WHERE id = ?').run(status, capacity, id);
  res.json({ message: '更新成功' });
});

router.delete('/rooms/:id', authenticateToken, checkRole('admin'), (req, res) => {
  const { id } = req.params;
  
  const bedCount = db.prepare('SELECT COUNT(*) as count FROM beds WHERE room_id = ? AND status = "occupied"').get(id);
  if (bedCount.count > 0) {
    return res.status(400).json({ message: '该房间有学生入住，不能删除' });
  }
  
  db.prepare('DELETE FROM beds WHERE room_id = ?').run(id);
  db.prepare('DELETE FROM rooms WHERE id = ?').run(id);
  res.json({ message: '删除成功' });
});

router.get('/beds', authenticateToken, (req, res) => {
  const { room_id, status } = req.query;
  let sql = `
    SELECT bed.*, r.room_number, r.building_id, b.name as building_name,
      s.name as student_name, s.student_no
    FROM beds bed
    LEFT JOIN rooms r ON bed.room_id = r.id
    LEFT JOIN buildings b ON r.building_id = b.id
    LEFT JOIN students s ON bed.student_id = s.id
    WHERE 1=1
  `;
  const params = [];
  
  if (room_id) {
    sql += ' AND bed.room_id = ?';
    params.push(room_id);
  }
  if (status) {
    sql += ' AND bed.status = ?';
    params.push(status);
  }
  
  sql += ' ORDER BY b.id, r.floor, r.room_number, bed.bed_number';
  
  const beds = db.prepare(sql).all(...params);
  res.json(beds);
});

module.exports = router;
