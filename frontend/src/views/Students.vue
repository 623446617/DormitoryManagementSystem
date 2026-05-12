<template>
  <div>
    <div style="margin-bottom: 16px">
      <a-space>
        <a-input v-model="keyword" placeholder="学号/姓名" style="width: 150px" allow-clear @pressEnter="loadData" />
        <a-select v-model="status" style="width: 120px" placeholder="状态" allow-clear @change="loadData">
          <a-select-option value="not_checked_in">未入住</a-select-option>
          <a-select-option value="checked_in">已入住</a-select-option>
          <a-select-option value="checked_out">已退宿</a-select-option>
        </a-select>
        <a-button type="primary" @click="loadData">查询</a-button>
        <a-button type="primary" @click="handleAdd">新增学生</a-button>
      </a-space>
    </div>
    <a-table :columns="columns" :data-source="data" :loading="loading" row-key="id">
      <template #gender="text">
        <span v-if="text === 'male'">男</span>
        <span v-else>女</span>
      </template>
      <template #status="text">
        <a-tag v-if="text === 'checked_in'" color="green">已入住</a-tag>
        <a-tag v-else-if="text === 'not_checked_in'" color="orange">未入住</a-tag>
        <a-tag v-else color="default">已退宿</a-tag>
      </template>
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
    <a-modal v-model="visible" :title="form.id ? '编辑学生' : '新增学生'" @ok="handleSubmit" width="600px">
      <a-form :form="form" :label-col="{ span: 6 }" :wrapper-col="{ span: 16 }">
        <a-form-item label="学号">
          <a-input v-decorator="['student_no', { rules: [{ required: true, message: '请输入学号' }] }]" />
        </a-form-item>
        <a-form-item label="姓名">
          <a-input v-decorator="['name', { rules: [{ required: true, message: '请输入姓名' }] }]" />
        </a-form-item>
        <a-form-item label="性别">
          <a-radio-group v-decorator="['gender', { rules: [{ required: true, message: '请选择性别' }] }]">
            <a-radio value="male">男</a-radio>
            <a-radio value="female">女</a-radio>
          </a-radio-group>
        </a-form-item>
        <a-form-item label="班级">
          <a-input v-decorator="['class_name']" />
        </a-form-item>
        <a-form-item label="学院">
          <a-input v-decorator="['department']" />
        </a-form-item>
        <a-form-item label="手机号">
          <a-input v-decorator="['phone']" />
        </a-form-item>
        <a-form-item label="邮箱">
          <a-input v-decorator="['email']" />
        </a-form-item>
      </a-form>
    </a-modal>
    <a-modal v-model="detailVisible" title="学生详情" width="800px" :footer="null">
      <a-descriptions :column="2" bordered>
        <a-descriptions-item label="学号">{{ studentDetail.student_no }}</a-descriptions-item>
        <a-descriptions-item label="姓名">{{ studentDetail.name }}</a-descriptions-item>
        <a-descriptions-item label="性别">{{ studentDetail.gender === 'male' ? '男' : '女' }}</a-descriptions-item>
        <a-descriptions-item label="班级">{{ studentDetail.class_name }}</a-descriptions-item>
        <a-descriptions-item label="学院">{{ studentDetail.department }}</a-descriptions-item>
        <a-descriptions-item label="手机号">{{ studentDetail.phone }}</a-descriptions-item>
        <a-descriptions-item label="邮箱">{{ studentDetail.email }}</a-descriptions-item>
        <a-descriptions-item label="状态">
          <a-tag v-if="studentDetail.status === 'checked_in'" color="green">已入住</a-tag>
          <a-tag v-else-if="studentDetail.status === 'not_checked_in'" color="orange">未入住</a-tag>
          <a-tag v-else color="default">已退宿</a-tag>
        </a-descriptions-item>
        <a-descriptions-item v-if="studentDetail.bed" label="楼栋">{{ studentDetail.bed.building_name }}</a-descriptions-item>
        <a-descriptions-item v-if="studentDetail.bed" label="房间">{{ studentDetail.bed.room_number }}</a-descriptions-item>
        <a-descriptions-item v-if="studentDetail.bed" label="床位">{{ studentDetail.bed.bed_number }}</a-descriptions-item>
      </a-descriptions>
      <a-divider>住宿记录</a-divider>
      <a-table :columns="recordColumns" :data-source="studentDetail.records" row-key="id" size="small">
        <template #type="text">
          <a-tag v-if="text === 'check_in'" color="green">入住</a-tag>
          <a-tag v-else-if="text === 'change'" color="blue">调宿</a-tag>
          <a-tag v-else color="orange">退宿</a-tag>
        </template>
      </a-table>
    </a-modal>
  </div>
</template>

<script>
import request from '@/utils/request'

export default {
  name: 'Students',
  data() {
    return {
      data: [],
      keyword: '',
      status: undefined,
      loading: false,
      visible: false,
      detailVisible: false,
      studentDetail: {},
      form: this.$form.createForm(this),
      columns: [
        { title: 'ID', dataIndex: 'id', width: 60 },
        { title: '学号', dataIndex: 'student_no' },
        { title: '姓名', dataIndex: 'name' },
        { title: '性别', dataIndex: 'gender', scopedSlots: { customRender: 'gender' }, width: 60 },
        { title: '班级', dataIndex: 'class_name' },
        { title: '学院', dataIndex: 'department' },
        { title: '楼栋', dataIndex: 'building_name' },
        { title: '房间', dataIndex: 'room_number' },
        { title: '状态', dataIndex: 'status', scopedSlots: { customRender: 'status' }, width: 80 },
        { title: '操作', scopedSlots: { customRender: 'action' }, width: 150 }
      ],
      recordColumns: [
        { title: '类型', dataIndex: 'type', scopedSlots: { customRender: 'type' } },
        { title: '楼栋', dataIndex: 'building_name' },
        { title: '房间', dataIndex: 'room_number' },
        { title: '时间', dataIndex: 'check_in_time' },
        { title: '备注', dataIndex: 'remark' }
      ]
    }
  },
  mounted() {
    this.loadData()
  },
  methods: {
    async loadData() {
      this.loading = true
      try {
        const params = {}
        if (this.keyword) params.keyword = this.keyword
        if (this.status) params.status = this.status
        this.data = await request.get('/students/students', { params })
      } finally {
        this.loading = false
      }
    },
    handleAdd() {
      this.form = this.$form.createForm(this)
      this.form.id = null
      this.visible = true
    },
    handleEdit(record) {
      this.form = this.$form.createForm(this)
      this.form.id = record.id
      this.$nextTick(() => {
        this.form.setFieldsValue({
          student_no: record.student_no,
          name: record.name,
          gender: record.gender,
          class_name: record.class_name,
          department: record.department,
          phone: record.phone,
          email: record.email
        })
      })
      this.visible = true
    },
    handleSubmit() {
      this.form.validateFields(async (err, values) => {
        if (!err) {
          try {
            if (this.form.id) {
              await request.put(`/students/students/${this.form.id}`, values)
              this.$message.success('更新成功')
            } else {
              await request.post('/students/students', values)
              this.$message.success('创建成功')
            }
            this.visible = false
            this.loadData()
          } catch (error) {
            console.error(error)
          }
        }
      })
    },
    async handleDelete(id) {
      await request.delete(`/students/students/${id}`)
      this.$message.success('删除成功')
      this.loadData()
    },
    async handleView(record) {
      this.studentDetail = await request.get(`/students/students/${record.id}`)
      this.detailVisible = true
    }
  }
}
</script>
