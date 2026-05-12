<template>
  <div>
    <a-row :gutter="16">
      <a-col :span="6">
        <a-card>
          <a-statistic title="楼栋总数" :value="stats.building_count" suffix="栋">
            <template #prefix>
              <a-icon type="bank" style="color: #1890ff" />
            </template>
          </a-statistic>
        </a-card>
      </a-col>
      <a-col :span="6">
        <a-card>
          <a-statistic title="房间总数" :value="stats.room_count" suffix="间">
            <template #prefix>
              <a-icon type="home" style="color: #52c41a" />
            </template>
          </a-statistic>
        </a-card>
      </a-col>
      <a-col :span="6">
        <a-card>
          <a-statistic title="入住学生" :value="stats.checked_in_count" suffix="人">
            <template #prefix>
              <a-icon type="team" style="color: #faad14" />
            </template>
          </a-statistic>
        </a-card>
      </a-col>
      <a-col :span="6">
        <a-card>
          <a-statistic title="待处理报修" :value="stats.pending_repairs" suffix="件">
            <template #prefix>
              <a-icon type="tool" :style="{ color: stats.pending_repairs > 0 ? '#f5222d' : '#52c41a' }" />
            </template>
          </a-statistic>
        </a-card>
      </a-col>
    </a-row>
    <a-row :gutter="16" style="margin-top: 16px">
      <a-col :span="12">
        <a-card title="住宿情况统计">
          <a-table :columns="deptColumns" :data-source="deptData" :pagination="false" size="small" />
        </a-card>
      </a-col>
      <a-col :span="12">
        <a-card title="楼栋入住情况">
          <a-table :columns="buildingColumns" :data-source="buildingData" :pagination="false" size="small" />
        </a-card>
      </a-col>
    </a-row>
  </div>
</template>

<script>
import request from '@/utils/request'

export default {
  name: 'Dashboard',
  data() {
    return {
      stats: {},
      deptData: [],
      buildingData: [],
      deptColumns: [
        { title: '学院', dataIndex: 'department' },
        { title: '总人数', dataIndex: 'total_count' },
        { title: '已入住', dataIndex: 'checked_in_count' },
        { title: '未入住', dataIndex: 'not_checked_in_count' }
      ],
      buildingColumns: [
        { title: '楼栋', dataIndex: 'name' },
        { title: '总床位', dataIndex: 'total_beds' },
        { title: '已入住', dataIndex: 'occupied_beds' },
        { title: '入住率', customRender: (text, record) => {
          const rate = record.total_beds > 0 ? (record.occupied_beds / record.total_beds * 100).toFixed(1) : 0
          return `${rate}%`
        }}
      ]
    }
  },
  mounted() {
    this.loadStats()
    this.loadDeptStats()
    this.loadBuildingStats()
  },
  methods: {
    async loadStats() {
      this.stats = await request.get('/statistics/overview')
    },
    async loadDeptStats() {
      this.deptData = await request.get('/statistics/department')
    },
    async loadBuildingStats() {
      this.buildingData = await request.get('/statistics/accommodation')
    }
  }
}
</script>
