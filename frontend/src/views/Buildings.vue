<template>
  <div>
    <div style="margin-bottom: 16px">
      <a-button type="primary" @click="handleAdd">新增楼栋</a-button>
    </div>
    <a-table :columns="columns" :data-source="data" :loading="loading" row-key="id">
      <template #gender="text">
        <span v-if="text === 'male'">男生楼</span>
        <span v-else-if="text === 'female'">女生楼</span>
        <span v-else>混合楼</span>
      </template>
      <template #action="text, record">
        <a-space>
          <a @click="handleEdit(record)">编辑</a>
          <a @click="handleViewRooms(record)">查看房间</a>
          <a-popconfirm title="确定删除?" @confirm="handleDelete(record.id)">
            <a style="color: red">删除</a>
          </a-popconfirm>
        </a-space>
      </template>
    </a-table>
    <a-modal v-model="visible" :title="form.id ? '编辑楼栋' : '新增楼栋'" @ok="handleSubmit">
      <a-form :form="form" :label-col="{ span: 6 }" :wrapper-col="{ span: 16 }">
        <a-form-item label="楼栋名称">
          <a-input v-decorator="['name', { rules: [{ required: true, message: '请输入楼栋名称' }] }]" />
        </a-form-item>
        <a-form-item label="楼层数">
          <a-input-number v-decorator="['floors', { rules: [{ required: true, message: '请输入楼层数' }] }]" :min="1" style="width: 100%" />
        </a-form-item>
        <a-form-item label="每层房间数">
          <a-input-number v-decorator="['rooms_per_floor', { rules: [{ required: true, message: '请输入每层房间数' }] }]" :min="1" style="width: 100%" />
        </a-form-item>
        <a-form-item label="类型">
          <a-select v-decorator="['gender']">
            <a-select-option value="male">男生楼</a-select-option>
            <a-select-option value="female">女生楼</a-select-option>
            <a-select-option value="mixed">混合楼</a-select-option>
          </a-select>
        </a-form-item>
        <a-form-item label="宿管">
          <a-select v-decorator="['manager_id']" allow-clear>
            <a-select-option v-for="m in managers" :key="m.id" :value="m.id">{{ m.name }}</a-select-option>
          </a-select>
        </a-form-item>
      </a-form>
    </a-modal>
    <a-modal v-model="roomVisible" title="房间列表" width="800px" :footer="null">
      <a-table :columns="roomColumns" :data-source="rooms" :loading="roomLoading" row-key="id" size="small">
        <template #status="text">
          <a-tag v-if="text === 'available'" color="green">可入住</a-tag>
          <a-tag v-else-if="text === 'full'" color="red">已满</a-tag>
          <a-tag v-else color="orange">维护中</a-tag>
        </template>
      </a-table>
    </a-modal>
  </div>
</template>

<script>
import request from '@/utils/request'

export default {
  name: 'Buildings',
  data() {
    return {
      data: [],
      managers: [],
      rooms: [],
      loading: false,
      roomLoading: false,
      visible: false,
      roomVisible: false,
      form: this.$form.createForm(this),
      columns: [
        { title: 'ID', dataIndex: 'id', width: 60 },
        { title: '楼栋名称', dataIndex: 'name' },
        { title: '楼层数', dataIndex: 'floors' },
        { title: '每层房间数', dataIndex: 'rooms_per_floor' },
        { title: '类型', dataIndex: 'gender', scopedSlots: { customRender: 'gender' } },
        { title: '宿管', dataIndex: 'manager_name' },
        { title: '房间数', dataIndex: 'room_count' },
        { title: '满房数', dataIndex: 'full_room_count' },
        { title: '操作', scopedSlots: { customRender: 'action' }, width: 180 }
      ],
      roomColumns: [
        { title: '房间号', dataIndex: 'room_number' },
        { title: '楼层', dataIndex: 'floor' },
        { title: '容量', dataIndex: 'capacity' },
        { title: '已住', dataIndex: 'occupied_beds' },
        { title: '状态', dataIndex: 'status', scopedSlots: { customRender: 'status' } }
      ]
    }
  },
  mounted() {
    this.loadData()
    this.loadManagers()
  },
  methods: {
    async loadData() {
      this.loading = true
      try {
        this.data = await request.get('/buildings/buildings')
      } finally {
        this.loading = false
      }
    },
    async loadManagers() {
      const users = await request.get('/auth/users')
      this.managers = users.filter(u => u.role === 'manager')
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
          name: record.name,
          floors: record.floors,
          rooms_per_floor: record.rooms_per_floor,
          gender: record.gender,
          manager_id: record.manager_id
        })
      })
      this.visible = true
    },
    handleSubmit() {
      this.form.validateFields(async (err, values) => {
        if (!err) {
          try {
            if (this.form.id) {
              await request.put(`/buildings/buildings/${this.form.id}`, values)
              this.$message.success('更新成功')
            } else {
              await request.post('/buildings/buildings', values)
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
      await request.delete(`/buildings/buildings/${id}`)
      this.$message.success('删除成功')
      this.loadData()
    },
    async handleViewRooms(record) {
      this.roomVisible = true
      this.roomLoading = true
      try {
        this.rooms = await request.get('/buildings/rooms', { params: { building_id: record.id } })
      } finally {
        this.roomLoading = false
      }
    }
  }
}
</script>
