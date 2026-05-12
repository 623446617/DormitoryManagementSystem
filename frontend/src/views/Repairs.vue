<template>
  <div>
    <div style="margin-bottom: 16px">
      <a-space>
        <a-select v-model="status" style="width: 120px" placeholder="状态" allow-clear @change="loadData">
          <a-select-option value="pending">待处理</a-select-option>
          <a-select-option value="processing">处理中</a-select-option>
          <a-select-option value="completed">已完成</a-select-option>
          <a-select-option value="rejected">已拒绝</a-select-option>
        </a-select>
        <a-select v-model="buildingId" style="width: 150px" placeholder="楼栋" allow-clear @change="loadData">
          <a-select-option v-for="b in buildings" :key="b.id" :value="b.id">{{ b.name }}</a-select-option>
        </a-select>
        <a-button type="primary" @click="handleAdd">新增报修</a-button>
      </a-space>
    </div>
    <a-table :columns="columns" :data-source="data" :loading="loading" row-key="id">
      <template #status="text">
        <a-tag v-if="text === 'pending'" color="orange">待处理</a-tag>
        <a-tag v-else-if="text === 'processing'" color="blue">处理中</a-tag>
        <a-tag v-else-if="text === 'completed'" color="green">已完成</a-tag>
        <a-tag v-else color="red">已拒绝</a-tag>
      </template>
      <template #action="text, record">
        <a-space>
          <a @click="handleView(record)">查看</a>
          <a v-if="canManage && record.status === 'pending'" @click="handleProcess(record, 'processing')">开始处理</a>
          <a v-if="canManage && record.status === 'processing'" @click="handleProcess(record, 'completed')">完成</a>
          <a v-if="canManage && ['pending', 'processing'].includes(record.status)" @click="handleReject(record)">拒绝</a>
          <a-popconfirm v-if="canManage" title="确定删除?" @confirm="handleDelete(record.id)">
            <a style="color: red">删除</a>
          </a-popconfirm>
        </a-space>
      </template>
    </a-table>
    <a-modal v-model="visible" title="新增报修" @ok="handleSubmit">
      <a-form :form="form" :label-col="{ span: 6 }" :wrapper-col="{ span: 16 }">
        <a-form-item label="楼栋">
          <a-select v-decorator="['building_id', { rules: [{ required: true }] }]" @change="handleBuildingChange">
            <a-select-option v-for="b in buildings" :key="b.id" :value="b.id">{{ b.name }}</a-select-option>
          </a-select>
        </a-form-item>
        <a-form-item label="房间">
          <a-select v-decorator="['room_id', { rules: [{ required: true }] }]">
            <a-select-option v-for="r in filteredRooms" :key="r.id" :value="r.id">{{ r.room_number }}</a-select-option>
          </a-select>
        </a-form-item>
        <a-form-item label="报修项目">
          <a-input v-decorator="['item_name', { rules: [{ required: true, message: '请输入报修项目' }] }]" />
        </a-form-item>
        <a-form-item label="问题描述">
          <a-textarea v-decorator="['description']" :rows="3" />
        </a-form-item>
      </a-form>
    </a-modal>
    <a-modal v-model="detailVisible" title="报修详情" width="600px" :footer="null">
      <a-descriptions :column="2" bordered>
        <a-descriptions-item label="楼栋">{{ detail.building_name }}</a-descriptions-item>
        <a-descriptions-item label="房间">{{ detail.room_number }}</a-descriptions-item>
        <a-descriptions-item label="报修项目" :span="2">{{ detail.item_name }}</a-descriptions-item>
        <a-descriptions-item label="问题描述" :span="2">{{ detail.description }}</a-descriptions-item>
        <a-descriptions-item label="状态">
          <a-tag v-if="detail.status === 'pending'" color="orange">待处理</a-tag>
          <a-tag v-else-if="detail.status === 'processing'" color="blue">处理中</a-tag>
          <a-tag v-else-if="detail.status === 'completed'" color="green">已完成</a-tag>
          <a-tag v-else color="red">已拒绝</a-tag>
        </a-descriptions-item>
        <a-descriptions-item label="报修人">{{ detail.reporter_name }}</a-descriptions-item>
        <a-descriptions-item label="报修时间">{{ detail.created_at }}</a-descriptions-item>
        <a-descriptions-item label="处理人">{{ detail.handler_name }}</a-descriptions-item>
        <a-descriptions-item label="处理时间">{{ detail.handle_time }}</a-descriptions-item>
        <a-descriptions-item label="处理备注" :span="2">{{ detail.handle_remark }}</a-descriptions-item>
      </a-descriptions>
    </a-modal>
    <a-modal v-model="rejectVisible" title="拒绝原因" @ok="handleRejectOk">
      <a-input v-model="rejectReason" placeholder="请输入拒绝原因" />
    </a-modal>
  </div>
</template>

<script>
import request from '@/utils/request'

export default {
  name: 'Repairs',
  data() {
    return {
      data: [],
      buildings: [],
      rooms: [],
      status: undefined,
      buildingId: undefined,
      loading: false,
      visible: false,
      detailVisible: false,
      rejectVisible: false,
      detail: {},
      rejectId: null,
      rejectReason: '',
      form: this.$form.createForm(this),
      columns: [
        { title: 'ID', dataIndex: 'id', width: 60 },
        { title: '楼栋', dataIndex: 'building_name' },
        { title: '房间', dataIndex: 'room_number' },
        { title: '报修项目', dataIndex: 'item_name' },
        { title: '问题描述', dataIndex: 'description', ellipsis: true },
        { title: '状态', dataIndex: 'status', scopedSlots: { customRender: 'status' }, width: 80 },
        { title: '报修人', dataIndex: 'reporter_name' },
        { title: '报修时间', dataIndex: 'created_at', width: 160 },
        { title: '操作', scopedSlots: { customRender: 'action' }, width: 180 }
      ]
    }
  },
  computed: {
    canManage() {
      return ['admin', 'manager'].includes(this.$store.getters.userRole)
    },
    filteredRooms() {
      const buildingId = this.form.getFieldValue('building_id')
      if (!buildingId) return []
      return this.rooms.filter(r => r.building_id === buildingId)
    }
  },
  mounted() {
    this.loadBuildings()
    this.loadRooms()
    this.loadData()
  },
  methods: {
    async loadBuildings() {
      this.buildings = await request.get('/buildings/buildings')
    },
    async loadRooms() {
      this.rooms = await request.get('/buildings/rooms')
    },
    async loadData() {
      this.loading = true
      try {
        const params = {}
        if (this.status) params.status = this.status
        if (this.buildingId) params.building_id = this.buildingId
        this.data = await request.get('/repairs/repairs', { params })
      } finally {
        this.loading = false
      }
    },
    handleBuildingChange() {
      this.form.setFieldsValue({ room_id: undefined })
    },
    handleAdd() {
      this.form = this.$form.createForm(this)
      this.visible = true
    },
    handleSubmit() {
      this.form.validateFields(async (err, values) => {
        if (!err) {
          try {
            await request.post('/repairs/repairs', values)
            this.$message.success('报修成功')
            this.visible = false
            this.loadData()
          } catch (error) {
            console.error(error)
          }
        }
      })
    },
    async handleView(record) {
      this.detail = await request.get(`/repairs/repairs/${record.id}`)
      this.detailVisible = true
    },
    async handleProcess(record, status) {
      await request.put(`/repairs/repairs/${record.id}`, { status })
      this.$message.success('处理成功')
      this.loadData()
    },
    handleReject(record) {
      this.rejectId = record.id
      this.rejectReason = ''
      this.rejectVisible = true
    },
    async handleRejectOk() {
      await request.put(`/repairs/repairs/${this.rejectId}`, { status: 'rejected', handle_remark: this.rejectReason })
      this.$message.success('已拒绝')
      this.rejectVisible = false
      this.loadData()
    },
    async handleDelete(id) {
      await request.delete(`/repairs/repairs/${id}`)
      this.$message.success('删除成功')
      this.loadData()
    }
  }
}
</script>
