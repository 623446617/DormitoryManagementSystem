<template>
  <div>
    <div style="margin-bottom: 16px">
      <a-space>
        <a-input v-model="keyword" placeholder="学号/姓名" style="width: 150px" allow-clear @pressEnter="loadData" />
        <a-select v-model="violationType" style="width: 150px" placeholder="违纪类型" allow-clear @change="loadData">
          <a-select-option value="晚归">晚归</a-select-option>
          <a-select-option value="夜不归宿">夜不归宿</a-select-option>
          <a-select-option value="使用违规电器">使用违规电器</a-select-option>
          <a-select-option value="私拉电线">私拉电线</a-select-option>
          <a-select-option value="饲养宠物">饲养宠物</a-select-option>
          <a-select-option value="喧哗吵闹">喧哗吵闹</a-select-option>
          <a-select-option value="其他">其他</a-select-option>
        </a-select>
        <a-button type="primary" @click="loadData">查询</a-button>
        <a-button type="primary" @click="handleAdd">新增违纪</a-button>
      </a-space>
    </div>
    <a-table :columns="columns" :data-source="data" :loading="loading" row-key="id">
      <template #action="text, record">
        <a-space>
          <a @click="handleView(record)">查看</a>
          <a @click="handleEdit(record)">编辑</a>
          <a-popconfirm title="确定删除?" @confirm="handleDelete(record.id)">
            <a style="color: red">删除</a>
          </a-popconfirm>
        </a-space>
      </template>
    </a-table>
    <a-modal v-model="visible" :title="form.id ? '编辑违纪' : '新增违纪'" @ok="handleSubmit" width="600px">
      <a-form :form="form" :label-col="{ span: 6 }" :wrapper-col="{ span: 16 }">
        <a-form-item label="违纪学生">
          <a-select v-decorator="['student_id', { rules: [{ required: true }] }]" show-search :filter-option="filterOption" placeholder="搜索学号或姓名" @change="handleStudentChange">
            <a-select-option v-for="s in students" :key="s.id" :value="s.id">{{ s.student_no }} - {{ s.name }}</a-select-option>
          </a-select>
        </a-form-item>
        <a-form-item label="违纪房间">
          <a-input v-model="studentRoom" readonly />
        </a-form-item>
        <a-form-item label="违纪类型">
          <a-select v-decorator="['violation_type', { rules: [{ required: true }] }]">
            <a-select-option value="晚归">晚归</a-select-option>
            <a-select-option value="夜不归宿">夜不归宿</a-select-option>
            <a-select-option value="使用违规电器">使用违规电器</a-select-option>
            <a-select-option value="私拉电线">私拉电线</a-select-option>
            <a-select-option value="饲养宠物">饲养宠物</a-select-option>
            <a-select-option value="喧哗吵闹">喧哗吵闹</a-select-option>
            <a-select-option value="其他">其他</a-select-option>
          </a-select>
        </a-form-item>
        <a-form-item label="违纪描述">
          <a-textarea v-decorator="['description']" :rows="2" />
        </a-form-item>
        <a-form-item label="处理结果">
          <a-textarea v-decorator="['punishment']" :rows="2" placeholder="如：警告、通报批评等" />
        </a-form-item>
        <a-form-item label="备注">
          <a-textarea v-decorator="['remark']" :rows="2" />
        </a-form-item>
      </a-form>
    </a-modal>
    <a-modal v-model="detailVisible" title="违纪详情" width="600px" :footer="null">
      <a-descriptions :column="2" bordered>
        <a-descriptions-item label="学号">{{ detail.student_no }}</a-descriptions-item>
        <a-descriptions-item label="姓名">{{ detail.student_name }}</a-descriptions-item>
        <a-descriptions-item label="楼栋">{{ detail.building_name }}</a-descriptions-item>
        <a-descriptions-item label="房间">{{ detail.room_number }}</a-descriptions-item>
        <a-descriptions-item label="违纪类型" :span="2">{{ detail.violation_type }}</a-descriptions-item>
        <a-descriptions-item label="违纪描述" :span="2">{{ detail.description }}</a-descriptions-item>
        <a-descriptions-item label="处理结果" :span="2">{{ detail.punishment }}</a-descriptions-item>
        <a-descriptions-item label="处理人">{{ detail.handler_name }}</a-descriptions-item>
        <a-descriptions-item label="处理时间">{{ detail.handle_time }}</a-descriptions-item>
        <a-descriptions-item label="备注" :span="2">{{ detail.remark }}</a-descriptions-item>
      </a-descriptions>
    </a-modal>
  </div>
</template>

<script>
import request from '@/utils/request'

export default {
  name: 'Violations',
  data() {
    return {
      data: [],
      students: [],
      keyword: '',
      violationType: undefined,
      loading: false,
      visible: false,
      detailVisible: false,
      detail: {},
      studentRoom: '',
      form: this.$form.createForm(this),
      columns: [
        { title: 'ID', dataIndex: 'id', width: 60 },
        { title: '学号', dataIndex: 'student_no' },
        { title: '姓名', dataIndex: 'student_name' },
        { title: '楼栋', dataIndex: 'building_name' },
        { title: '房间', dataIndex: 'room_number' },
        { title: '违纪类型', dataIndex: 'violation_type' },
        { title: '处理结果', dataIndex: 'punishment', ellipsis: true },
        { title: '处理时间', dataIndex: 'handle_time', width: 160 },
        { title: '操作', scopedSlots: { customRender: 'action' }, width: 150 }
      ]
    }
  },
  mounted() {
    this.loadStudents()
    this.loadData()
  },
  methods: {
    async loadStudents() {
      this.students = await request.get('/students/students')
    },
    async loadData() {
      this.loading = true
      try {
        const params = {}
        if (this.keyword) params.keyword = this.keyword
        if (this.violationType) params.violation_type = this.violationType
        this.data = await request.get('/violations/violations', { params })
      } finally {
        this.loading = false
      }
    },
    filterOption(input, option) {
      return option.componentOptions.children[0].text.toLowerCase().indexOf(input.toLowerCase()) >= 0
    },
    handleStudentChange(value) {
      const student = this.students.find(s => s.id === value)
      if (student && student.room_id) {
        this.studentRoom = `${student.building_name} ${student.room_number}`
        this.form.setFieldsValue({ room_id: student.room_id })
      } else {
        this.studentRoom = '该学生未入住'
      }
    },
    handleAdd() {
      this.form = this.$form.createForm(this)
      this.form.id = null
      this.studentRoom = ''
      this.visible = true
    },
    handleEdit(record) {
      this.form = this.$form.createForm(this)
      this.form.id = record.id
      this.studentRoom = `${record.building_name} ${record.room_number}`
      this.$nextTick(() => {
        this.form.setFieldsValue({
          student_id: record.student_id,
          violation_type: record.violation_type,
          description: record.description,
          punishment: record.punishment,
          remark: record.remark
        })
      })
      this.visible = true
    },
    handleSubmit() {
      this.form.validateFields(async (err, values) => {
        if (!err) {
          const student = this.students.find(s => s.id === values.student_id)
          if (!student || !student.room_id) {
            this.$message.error('该学生未入住，无法登记违纪')
            return
          }
          try {
            const data = {
              ...values,
              room_id: student.room_id
            }
            if (this.form.id) {
              await request.put(`/violations/violations/${this.form.id}`, data)
              this.$message.success('更新成功')
            } else {
              await request.post('/violations/violations', data)
              this.$message.success('登记成功')
            }
            this.visible = false
            this.loadData()
          } catch (error) {
            console.error(error)
          }
        }
      })
    },
    async handleView(record) {
      this.detail = await request.get(`/violations/violations/${record.id}`)
      this.detailVisible = true
    },
    async handleDelete(id) {
      await request.delete(`/violations/violations/${id}`)
      this.$message.success('删除成功')
      this.loadData()
    }
  }
}
</script>
