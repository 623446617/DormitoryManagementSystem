<template>
  <div>
    <div style="margin-bottom: 16px">
      <a-button type="primary" @click="handleAdd">新增用户</a-button>
    </div>
    <a-table :columns="columns" :data-source="data" :loading="loading" row-key="id">
      <template #role="text">
        <a-tag v-if="text === 'admin'" color="red">管理员</a-tag>
        <a-tag v-else-if="text === 'manager'" color="blue">宿管</a-tag>
        <a-tag v-else color="green">学生</a-tag>
      </template>
      <template #action="text, record">
        <a-space>
          <a @click="handleEdit(record)">编辑</a>
          <a-popconfirm title="确定删除?" @confirm="handleDelete(record.id)">
            <a style="color: red">删除</a>
          </a-popconfirm>
        </a-space>
      </template>
    </a-table>
    <a-modal v-model="visible" :title="form.id ? '编辑用户' : '新增用户'" @ok="handleSubmit">
      <a-form :form="form" :label-col="{ span: 6 }" :wrapper-col="{ span: 16 }">
        <a-form-item label="用户名">
          <a-input v-decorator="['username', { rules: [{ required: true, message: '请输入用户名' }] }]" />
        </a-form-item>
        <a-form-item label="密码">
          <a-input-password v-decorator="['password', { rules: [{ required: !form.id, message: '请输入密码' }] }]" placeholder="留空则不修改" />
        </a-form-item>
        <a-form-item label="姓名">
          <a-input v-decorator="['name', { rules: [{ required: true, message: '请输入姓名' }] }]" />
        </a-form-item>
        <a-form-item label="角色">
          <a-select v-decorator="['role', { rules: [{ required: true, message: '请选择角色' }] }]">
            <a-select-option value="admin">管理员</a-select-option>
            <a-select-option value="manager">宿管</a-select-option>
            <a-select-option value="student">学生</a-select-option>
          </a-select>
        </a-form-item>
        <a-form-item label="关联学生">
          <a-select v-decorator="['student_id']" show-search allow-clear :filter-option="filterOption" placeholder="选择关联学生">
            <a-select-option v-for="s in students" :key="s.id" :value="s.id">{{ s.student_no }} - {{ s.name }}</a-select-option>
          </a-select>
        </a-form-item>
      </a-form>
    </a-modal>
  </div>
</template>

<script>
import request from '@/utils/request'

export default {
  name: 'Users',
  data() {
    return {
      data: [],
      students: [],
      loading: false,
      visible: false,
      form: this.$form.createForm(this),
      columns: [
        { title: 'ID', dataIndex: 'id', width: 60 },
        { title: '用户名', dataIndex: 'username' },
        { title: '姓名', dataIndex: 'name' },
        { title: '角色', dataIndex: 'role', scopedSlots: { customRender: 'role' } },
        { title: '关联学号', dataIndex: 'student_no' },
        { title: '创建时间', dataIndex: 'created_at', width: 180 },
        { title: '操作', scopedSlots: { customRender: 'action' }, width: 120 }
      ]
    }
  },
  mounted() {
    this.loadData()
    this.loadStudents()
  },
  methods: {
    async loadData() {
      this.loading = true
      try {
        this.data = await request.get('/auth/users')
      } finally {
        this.loading = false
      }
    },
    async loadStudents() {
      this.students = await request.get('/students/students')
    },
    filterOption(input, option) {
      return option.componentOptions.children[0].text.toLowerCase().indexOf(input.toLowerCase()) >= 0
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
          username: record.username,
          name: record.name,
          role: record.role,
          student_id: record.student_id
        })
      })
      this.visible = true
    },
    handleSubmit() {
      this.form.validateFields(async (err, values) => {
        if (!err) {
          try {
            if (this.form.id) {
              await request.put(`/auth/users/${this.form.id}`, values)
              this.$message.success('更新成功')
            } else {
              await request.post('/auth/users', values)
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
      await request.delete(`/auth/users/${id}`)
      this.$message.success('删除成功')
      this.loadData()
    }
  }
}
</script>
