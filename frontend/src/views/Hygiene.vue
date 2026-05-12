<template>
  <div>
    <a-tabs default-active-key="1">
      <a-tab-pane key="1" tab="检查记录">
        <div style="margin-bottom: 16px">
          <a-space>
            <a-select v-model="buildingId" style="width: 150px" placeholder="选择楼栋" allow-clear @change="loadInspections">
              <a-select-option v-for="b in buildings" :key="b.id" :value="b.id">{{ b.name }}</a-select-option>
            </a-select>
            <a-range-picker v-model="dateRange" @change="loadInspections" />
            <a-button type="primary" @click="handleAdd">新增检查</a-button>
          </a-space>
        </div>
        <a-table :columns="columns" :data-source="data" :loading="loading" row-key="id">
          <template #score="text">
            <a-tag v-if="text >= 90" color="green">{{ text }}</a-tag>
            <a-tag v-else-if="text >= 60" color="blue">{{ text }}</a-tag>
            <a-tag v-else color="red">{{ text }}</a-tag>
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
      </a-tab-pane>
      <a-tab-pane key="2" tab="卫生排名">
        <div style="margin-bottom: 16px">
          <a-space>
            <a-select v-model="rankBuildingId" style="width: 150px" placeholder="选择楼栋" allow-clear @change="loadRanking">
              <a-select-option v-for="b in buildings" :key="b.id" :value="b.id">{{ b.name }}</a-select-option>
            </a-select>
            <a-range-picker v-model="rankDateRange" @change="loadRanking" />
          </a-space>
        </div>
        <a-table :columns="rankColumns" :data-source="ranking" :loading="rankLoading" row-key="room_id">
          <template #avg_score="text">
            <a-tag v-if="text >= 90" color="green">{{ text }}</a-tag>
            <a-tag v-else-if="text >= 60" color="blue">{{ text }}</a-tag>
            <a-tag v-else color="red">{{ text }}</a-tag>
          </template>
        </a-table>
      </a-tab-pane>
      <a-tab-pane key="3" tab="统计概况">
        <a-descriptions :column="3" bordered>
          <a-descriptions-item label="检查次数">{{ stats.total_inspections || 0 }}</a-descriptions-item>
          <a-descriptions-item label="平均分">{{ stats.avg_score?.toFixed(1) || 0 }}</a-descriptions-item>
          <a-descriptions-item label="最高分">{{ stats.max_score || 0 }}</a-descriptions-item>
          <a-descriptions-item label="最低分">{{ stats.min_score || 0 }}</a-descriptions-item>
          <a-descriptions-item label="优秀(>=90)">{{ stats.excellent_count || 0 }}</a-descriptions-item>
          <a-descriptions-item label="良好(60-89)">{{ stats.good_count || 0 }}</a-descriptions-item>
          <a-descriptions-item label="较差(<60)">{{ stats.poor_count || 0 }}</a-descriptions-item>
        </a-descriptions>
      </a-tab-pane>
    </a-tabs>
    <a-modal v-model="visible" :title="form.id ? '编辑检查' : '新增检查'" @ok="handleSubmit">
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
        <a-form-item label="检查日期">
          <a-date-picker v-decorator="['inspection_date', { rules: [{ required: true }] }]" style="width: 100%" />
        </a-form-item>
        <a-form-item label="评分">
          <a-input-number v-decorator="['score', { rules: [{ required: true }] }]" :min="0" :max="100" style="width: 100%" />
        </a-form-item>
        <a-form-item label="检查项">
          <a-textarea v-decorator="['items']" :rows="2" placeholder="如：地面、桌面、床铺、阳台" />
        </a-form-item>
        <a-form-item label="备注">
          <a-textarea v-decorator="['remark']" :rows="2" />
        </a-form-item>
      </a-form>
    </a-modal>
  </div>
</template>

<script>
import request from '@/utils/request'
import moment from 'moment'

export default {
  name: 'Hygiene',
  data() {
    return {
      data: [],
      buildings: [],
      rooms: [],
      ranking: [],
      stats: {},
      buildingId: undefined,
      dateRange: [],
      rankBuildingId: undefined,
      rankDateRange: [],
      loading: false,
      rankLoading: false,
      visible: false,
      form: this.$form.createForm(this),
      columns: [
        { title: 'ID', dataIndex: 'id', width: 60 },
        { title: '楼栋', dataIndex: 'building_name' },
        { title: '房间', dataIndex: 'room_number' },
        { title: '检查日期', dataIndex: 'inspection_date' },
        { title: '评分', dataIndex: 'score', scopedSlots: { customRender: 'score' } },
        { title: '检查人', dataIndex: 'inspector_name' },
        { title: '备注', dataIndex: 'remark' },
        { title: '操作', scopedSlots: { customRender: 'action' }, width: 100 }
      ],
      rankColumns: [
        { title: '排名', customRender: (text, record, index) => index + 1 },
        { title: '楼栋', dataIndex: 'building_name' },
        { title: '房间', dataIndex: 'room_number' },
        { title: '检查次数', dataIndex: 'inspection_count' },
        { title: '平均分', dataIndex: 'avg_score', scopedSlots: { customRender: 'avg_score' } },
        { title: '最低分', dataIndex: 'min_score' },
        { title: '最高分', dataIndex: 'max_score' }
      ]
    }
  },
  computed: {
    filteredRooms() {
      const buildingId = this.form.getFieldValue('building_id')
      if (!buildingId) return []
      return this.rooms.filter(r => r.building_id === buildingId)
    }
  },
  mounted() {
    this.loadBuildings()
    this.loadRooms()
    this.loadInspections()
    this.loadRanking()
    this.loadStats()
  },
  methods: {
    async loadBuildings() {
      this.buildings = await request.get('/buildings/buildings')
    },
    async loadRooms() {
      this.rooms = await request.get('/buildings/rooms')
    },
    async loadInspections() {
      this.loading = true
      try {
        const params = {}
        if (this.buildingId) params.building_id = this.buildingId
        if (this.dateRange && this.dateRange.length === 2) {
          params.start_date = this.dateRange[0].format('YYYY-MM-DD')
          params.end_date = this.dateRange[1].format('YYYY-MM-DD')
        }
        this.data = await request.get('/hygiene/inspections', { params })
      } finally {
        this.loading = false
      }
    },
    async loadRanking() {
      this.rankLoading = true
      try {
        const params = { limit: 20 }
        if (this.rankBuildingId) params.building_id = this.rankBuildingId
        if (this.rankDateRange && this.rankDateRange.length === 2) {
          params.start_date = this.rankDateRange[0].format('YYYY-MM-DD')
          params.end_date = this.rankDateRange[1].format('YYYY-MM-DD')
        }
        this.ranking = await request.get('/hygiene/ranking', { params })
      } finally {
        this.rankLoading = false
      }
    },
    async loadStats() {
      const params = {}
      if (this.buildingId) params.building_id = this.buildingId
      if (this.dateRange && this.dateRange.length === 2) {
        params.start_date = this.dateRange[0].format('YYYY-MM-DD')
        params.end_date = this.dateRange[1].format('YYYY-MM-DD')
      }
      this.stats = await request.get('/hygiene/statistics', { params })
    },
    handleBuildingChange() {
      this.form.setFieldsValue({ room_id: undefined })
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
          room_id: record.room_id,
          inspection_date: moment(record.inspection_date),
          score: record.score,
          items: record.items,
          remark: record.remark
        })
      })
      this.visible = true
    },
    handleSubmit() {
      this.form.validateFields(async (err, values) => {
        if (!err) {
          try {
            const data = {
              ...values,
              inspection_date: values.inspection_date.format('YYYY-MM-DD')
            }
            if (this.form.id) {
              await request.put(`/hygiene/inspections/${this.form.id}`, data)
              this.$message.success('更新成功')
            } else {
              await request.post('/hygiene/inspections', data)
              this.$message.success('添加成功')
            }
            this.visible = false
            this.loadInspections()
            this.loadRanking()
            this.loadStats()
          } catch (error) {
            console.error(error)
          }
        }
      })
    },
    async handleDelete(id) {
      await request.delete(`/hygiene/inspections/${id}`)
      this.$message.success('删除成功')
      this.loadInspections()
      this.loadRanking()
      this.loadStats()
    }
  }
}
</script>
