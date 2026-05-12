<template>
  <div>
    <a-tabs default-active-key="1">
      <a-tab-pane key="1" tab="访客登记">
        <a-form :form="form" :label-col="{ span: 4 }" :wrapper-col="{ span: 16 }">
          <a-form-item label="访客姓名">
            <a-input v-decorator="['visitor_name', { rules: [{ required: true, message: '请输入访客姓名' }] }]" />
          </a-form-item>
          <a-form-item label="联系电话">
            <a-input v-decorator="['visitor_phone']" />
          </a-form-item>
          <a-form-item label="身份证号">
            <a-input v-decorator="['visitor_id_card']" />
          </a-form-item>
          <a-form-item label="来访房间">
            <a-cascader v-decorator="['room_path', { rules: [{ required: true }] }]" :options="roomOptions" placeholder="选择楼栋/房间" />
          </a-form-item>
          <a-form-item label="被访学生">
            <a-select v-decorator="['target_student_id']" show-search allow-clear :filter-option="filterOption" placeholder="搜索学号或姓名">
              <a-select-option v-for="s in students" :key="s.id" :value="s.id">{{ s.student_no }} - {{ s.name }}</a-select-option>
            </a-select>
          </a-form-item>
          <a-form-item label="来访时间">
            <a-date-picker v-decorator="['visit_time', { rules: [{ required: true }] }]" show-time format="YYYY-MM-DD HH:mm:ss" style="width: 100%" />
          </a-form-item>
          <a-form-item label="来访事由">
            <a-textarea v-decorator="['purpose']" :rows="2" />
          </a-form-item>
          <a-form-item :wrapper-col="{ offset: 4, span: 16 }">
            <a-button type="primary" @click="handleSubmit">登记</a-button>
          </a-form-item>
        </a-form>
      </a-tab-pane>
      <a-tab-pane key="2" tab="当前访客">
        <a-table :columns="currentColumns" :data-source="currentVisitors" :loading="currentLoading" row-key="id">
          <template #action="text, record">
            <a-button type="primary" size="small" @click="handleLeave(record)">离访登记</a-button>
          </template>
        </a-table>
      </a-tab-pane>
      <a-tab-pane key="3" tab="历史记录">
        <div style="margin-bottom: 16px">
          <a-space>
            <a-input v-model="keyword" placeholder="姓名/电话/身份证" style="width: 200px" allow-clear @pressEnter="loadHistory" />
            <a-range-picker v-model="dateRange" @change="loadHistory" />
            <a-button type="primary" @click="loadHistory">查询</a-button>
          </a-space>
        </div>
        <a-table :columns="historyColumns" :data-source="history" :loading="historyLoading" row-key="id">
          <template #action="text, record">
            <a-popconfirm v-if="canManage" title="确定删除?" @confirm="handleDelete(record.id)">
              <a style="color: red">删除</a>
            </a-popconfirm>
          </template>
        </a-table>
      </a-tab-pane>
    </a-tabs>
  </div>
</template>

<script>
import request from '@/utils/request'
import moment from 'moment'

export default {
  name: 'Visitors',
  data() {
    return {
      students: [],
      buildings: [],
      rooms: [],
      currentVisitors: [],
      history: [],
      keyword: '',
      dateRange: [],
      currentLoading: false,
      historyLoading: false,
      form: this.$form.createForm(this),
      currentColumns: [
        { title: '访客姓名', dataIndex: 'visitor_name' },
        { title: '联系电话', dataIndex: 'visitor_phone' },
        { title: '楼栋', dataIndex: 'building_name' },
        { title: '房间', dataIndex: 'room_number' },
        { title: '被访学生', dataIndex: 'target_student_name' },
        { title: '来访时间', dataIndex: 'visit_time' },
        { title: '来访事由', dataIndex: 'purpose' },
        { title: '操作', scopedSlots: { customRender: 'action' }, width: 100 }
      ],
      historyColumns: [
        { title: '访客姓名', dataIndex: 'visitor_name' },
        { title: '联系电话', dataIndex: 'visitor_phone' },
        { title: '身份证号', dataIndex: 'visitor_id_card' },
        { title: '楼栋', dataIndex: 'building_name' },
        { title: '房间', dataIndex: 'room_number' },
        { title: '来访时间', dataIndex: 'visit_time' },
        { title: '离访时间', dataIndex: 'leave_time' },
        { title: '来访事由', dataIndex: 'purpose' },
        { title: '操作', scopedSlots: { customRender: 'action' }, width: 80 }
      ]
    }
  },
  computed: {
    canManage() {
      return ['admin', 'manager'].includes(this.$store.getters.userRole)
    },
    roomOptions() {
      const buildingMap = {}
      this.rooms.forEach(room => {
        if (!buildingMap[room.building_id]) {
          buildingMap[room.building_id] = {
            value: room.building_id,
            label: room.building_name,
            children: []
          }
        }
        buildingMap[room.building_id].children.push({
          value: room.id,
          label: room.room_number
        })
      })
      return Object.values(buildingMap)
    }
  },
  mounted() {
    this.loadStudents()
    this.loadBuildings()
    this.loadRooms()
    this.loadCurrentVisitors()
    this.loadHistory()
    this.form.setFieldsValue({ visit_time: moment() })
  },
  methods: {
    async loadStudents() {
      this.students = await request.get('/students/students')
    },
    async loadBuildings() {
      this.buildings = await request.get('/buildings/buildings')
    },
    async loadRooms() {
      this.rooms = await request.get('/buildings/rooms')
    },
    async loadCurrentVisitors() {
      this.currentLoading = true
      try {
        this.currentVisitors = await request.get('/visitors/current')
      } finally {
        this.currentLoading = false
      }
    },
    async loadHistory() {
      this.historyLoading = true
      try {
        const params = {}
        if (this.keyword) params.keyword = this.keyword
        if (this.dateRange && this.dateRange.length === 2) {
          params.start_date = this.dateRange[0].format('YYYY-MM-DD')
          params.end_date = this.dateRange[1].format('YYYY-MM-DD')
        }
        this.history = await request.get('/visitors/visitors', { params })
      } finally {
        this.historyLoading = false
      }
    },
    filterOption(input, option) {
      return option.componentOptions.children[0].text.toLowerCase().indexOf(input.toLowerCase()) >= 0
    },
    handleSubmit() {
      this.form.validateFields(async (err, values) => {
        if (!err) {
          try {
            await request.post('/visitors/visitors', {
              ...values,
              target_room_id: values.room_path[1],
              visit_time: values.visit_time.format('YYYY-MM-DD HH:mm:ss')
            })
            this.$message.success('登记成功')
            this.form.resetFields()
            this.form.setFieldsValue({ visit_time: moment() })
            this.loadCurrentVisitors()
            this.loadHistory()
          } catch (error) {
            console.error(error)
          }
        }
      })
    },
    async handleLeave(record) {
      await request.post(`/visitors/visitors/${record.id}/leave`)
      this.$message.success('离访登记成功')
      this.loadCurrentVisitors()
      this.loadHistory()
    },
    async handleDelete(id) {
      await request.delete(`/visitors/visitors/${id}`)
      this.$message.success('删除成功')
      this.loadHistory()
    }
  }
}
</script>
