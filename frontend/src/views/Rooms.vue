<template>
  <div>
    <div style="margin-bottom: 16px">
      <a-space>
        <a-select v-model="buildingId" style="width: 150px" placeholder="选择楼栋" allow-clear @change="loadData">
          <a-select-option v-for="b in buildings" :key="b.id" :value="b.id">{{ b.name }}</a-select-option>
        </a-select>
        <a-select v-model="status" style="width: 120px" placeholder="状态" allow-clear @change="loadData">
          <a-select-option value="available">可入住</a-select-option>
          <a-select-option value="full">已满</a-select-option>
          <a-select-option value="maintenance">维护中</a-select-option>
        </a-select>
        <a-button type="primary" @click="handleAdd">新增房间</a-button>
      </a-space>
    </div>
    <a-table :columns="columns" :data-source="data" :loading="loading" row-key="id">
      <template #status="text">
        <a-tag v-if="text === 'available'" color="green">可入住</a-tag>
        <a-tag v-else-if="text === 'full'" color="red">已满</a-tag>
        <a-tag v-else color="orange">维护中</a-tag>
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
    <a-modal v-model="visible" :title="form.id ? '编辑房间' : '新增房间'" @ok="handleSubmit">
      <a-form :form="form" :label-col="{ span: 6 }" :wrapper-col="{ span: 16 }">
        <a-form-item label="所属楼栋">
          <a-select v-decorator="['building_id', { rules: [{ required: true, message: '请选择楼栋' }] }]">
            <a-select-option v-for="b in buildings" :key="b.id" :value="b.id">{{ b.name }}</a-select-option>
          </a-select>
        </a-form-item>
        <a-form-item label="房间号">
          <a-input v-decorator="['room_number', { rules: [{ required: true, message: '请输入房间号' }] }]" />
        </a-form-item>
        <a-form-item label="楼层">
          <a-input-number v-decorator="['floor', { rules: [{ required: true, message: '请输入楼层' }] }]" :min="1" style="width: 100%" />
        </a-form-item>
        <a-form-item label="容量">
          <a-input-number v-decorator="['capacity', { initialValue: 4 }]" :min="1" :max="8" style="width: 100%" />
        </a-form-item>
        <a-form-item v-if="form.id" label="状态">
          <a-select v-decorator="['status']">
            <a-select-option value="available">可入住</a-select-option>
            <a-select-option value="full">已满</a-select-option>
            <a-select-option value="maintenance">维护中</a-select-option>
          </a-select>
        </a-form-item>
      </a-form>
    </a-modal>
    <a-modal v-model="detailVisible" title="房间详情" width="700px" :footer="null">
      <a-descriptions :column="2" bordered>
        <a-descriptions-item label="楼栋">{{ roomDetail.building_name }}</a-descriptions-item>
        <a-descriptions-item label="房间号">{{ roomDetail.room_number }}</a-descriptions-item>
        <a-descriptions-item label="楼层">{{ roomDetail.floor }}</a-descriptions-item>
        <a-descriptions-item label="容量">{{ roomDetail.capacity }}</a-descriptions-item>
        <a-descriptions-item label="已住人数">{{ roomDetail.current_count }}</a-descriptions-item>
        <a-descriptions-item label="状态">
          <a-tag v-if="roomDetail.status === 'available'" color="green">可入住</a-tag>
          <a-tag v-else-if="roomDetail.status === 'full'" color="red">已满</a-tag>
          <a-tag v-else color="orange">维护中</a-tag>
        </a-descriptions-item>
      </a-descriptions>
      <a-divider>床位信息</a-divider>
      <a-table :columns="bedColumns" :data-source="roomDetail.beds" row-key="id" size="small" :pagination="false">
        <template #status="text">
          <a-tag v-if="text === 'occupied'" color="blue">已入住</a-tag>
          <a-tag v-else color="default">空床位</a-tag>
        </template>
      </a-table>
    </a-modal>
  </div>
</template>

<script>
import request from '@/utils/request'

export default {
  name: 'Rooms',
  data() {
    return {
      data: [],
      buildings: [],
      buildingId: undefined,
      status: undefined,
      loading: false,
      visible: false,
      detailVisible: false,
      roomDetail: {},
      form: this.$form.createForm(this),
      columns: [
        { title: 'ID', dataIndex: 'id', width: 60 },
        { title: '楼栋', dataIndex: 'building_name' },
        { title: '房间号', dataIndex: 'room_number' },
        { title: '楼层', dataIndex: 'floor' },
        { title: '容量', dataIndex: 'capacity' },
        { title: '已住', dataIndex: 'occupied_beds' },
        { title: '状态', dataIndex: 'status', scopedSlots: { customRender: 'status' } },
        { title: '操作', scopedSlots: { customRender: 'action' }, width: 150 }
      ],
      bedColumns: [
        { title: '床位号', dataIndex: 'bed_number' },
        { title: '状态', dataIndex: 'status', scopedSlots: { customRender: 'status' } },
        { title: '学号', dataIndex: 'student_no' },
        { title: '姓名', dataIndex: 'student_name' }
      ]
    }
  },
  mounted() {
    this.loadBuildings()
    this.loadData()
  },
  methods: {
    async loadBuildings() {
      this.buildings = await request.get('/buildings/buildings')
    },
    async loadData() {
      this.loading = true
      try {
        const params = {}
        if (this.buildingId) params.building_id = this.buildingId
        if (this.status) params.status = this.status
        this.data = await request.get('/buildings/rooms', { params })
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
          building_id: record.building_id,
          room_number: record.room_number,
          floor: record.floor,
          capacity: record.capacity,
          status: record.status
        })
      })
      this.visible = true
    },
    handleSubmit() {
      this.form.validateFields(async (err, values) => {
        if (!err) {
          try {
            if (this.form.id) {
              await request.put(`/buildings/rooms/${this.form.id}`, values)
              this.$message.success('更新成功')
            } else {
              await request.post('/buildings/rooms', values)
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
      await request.delete(`/buildings/rooms/${id}`)
      this.$message.success('删除成功')
      this.loadData()
    },
    async handleView(record) {
      this.roomDetail = await request.get(`/buildings/rooms/${record.id}`)
      this.detailVisible = true
    }
  }
}
</script>
