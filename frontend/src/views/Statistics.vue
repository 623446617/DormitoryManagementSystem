<template>
  <div>
    <a-tabs default-active-key="1">
      <a-tab-pane key="1" tab="住宿统计">
        <a-row :gutter="16">
          <a-col :span="12">
            <a-card title="各学院住宿情况">
              <a-table :columns="deptColumns" :data-source="deptData" :pagination="false" size="small" />
            </a-card>
          </a-col>
          <a-col :span="12">
            <a-card title="各楼栋入住情况">
              <a-table :columns="buildingColumns" :data-source="buildingData" :pagination="false" size="small" />
            </a-card>
          </a-col>
        </a-row>
      </a-tab-pane>
      <a-tab-pane key="2" tab="卫生报表">
        <div style="margin-bottom: 16px">
          <a-space>
            <a-select v-model="hygieneBuildingId" style="width: 150px" placeholder="楼栋" allow-clear @change="loadHygieneReport">
              <a-select-option v-for="b in buildings" :key="b.id" :value="b.id">{{ b.name }}</a-select-option>
            </a-select>
            <a-range-picker v-model="hygieneDateRange" @change="loadHygieneReport" />
          </a-space>
        </div>
        <a-table :columns="hygieneColumns" :data-source="hygieneData" :loading="hygieneLoading" row-key="room_id" size="small">
          <template #avg_score="text">
            <a-tag v-if="text >= 90" color="green">{{ text }}</a-tag>
            <a-tag v-else-if="text >= 60" color="blue">{{ text }}</a-tag>
            <a-tag v-else color="red">{{ text }}</a-tag>
          </template>
        </a-table>
      </a-tab-pane>
      <a-tab-pane key="3" tab="报修报表">
        <div style="margin-bottom: 16px">
          <a-space>
            <a-select v-model="repairBuildingId" style="width: 150px" placeholder="楼栋" allow-clear @change="loadRepairReport">
              <a-select-option v-for="b in buildings" :key="b.id" :value="b.id">{{ b.name }}</a-select-option>
            </a-select>
            <a-range-picker v-model="repairDateRange" @change="loadRepairReport" />
          </a-space>
        </div>
        <a-table :columns="repairColumns" :data-source="repairData" :loading="repairLoading" row-key="room_id" size="small" />
      </a-tab-pane>
      <a-tab-pane key="4" tab="数据导出">
        <a-row :gutter="16">
          <a-col :span="8">
            <a-card title="学生信息导出">
              <a-button type="primary" block @click="exportStudents">导出学生信息</a-button>
            </a-card>
          </a-col>
          <a-col :span="8">
            <a-card title="卫生检查导出">
              <div style="margin-bottom: 8px">
                <a-range-picker v-model="exportHygieneRange" style="width: 100%" />
              </div>
              <a-button type="primary" block @click="exportHygiene">导出卫生记录</a-button>
            </a-card>
          </a-col>
          <a-col :span="8">
            <a-card title="报修记录导出">
              <div style="margin-bottom: 8px">
                <a-range-picker v-model="exportRepairRange" style="width: 100%" />
              </div>
              <a-button type="primary" block @click="exportRepairs">导出报修记录</a-button>
            </a-card>
          </a-col>
        </a-row>
      </a-tab-pane>
    </a-tabs>
  </div>
</template>

<script>
import request from '@/utils/request'
import moment from 'moment'

export default {
  name: 'Statistics',
  data() {
    return {
      buildings: [],
      deptData: [],
      buildingData: [],
      hygieneData: [],
      repairData: [],
      hygieneBuildingId: undefined,
      hygieneDateRange: [],
      repairBuildingId: undefined,
      repairDateRange: [],
      exportHygieneRange: [],
      exportRepairRange: [],
      hygieneLoading: false,
      repairLoading: false,
      deptColumns: [
        { title: '学院', dataIndex: 'department' },
        { title: '总人数', dataIndex: 'total_count' },
        { title: '已入住', dataIndex: 'checked_in_count' },
        { title: '未入住', dataIndex: 'not_checked_in_count' },
        { title: '已退宿', dataIndex: 'checked_out_count' }
      ],
      buildingColumns: [
        { title: '楼栋', dataIndex: 'name' },
        { title: '总床位', dataIndex: 'total_beds' },
        { title: '已入住', dataIndex: 'occupied_beds' },
        { title: '入住率', customRender: (text, record) => {
          const rate = record.total_beds > 0 ? (record.occupied_beds / record.total_beds * 100).toFixed(1) : 0
          return `${rate}%`
        }}
      ],
      hygieneColumns: [
        { title: '楼栋', dataIndex: 'building_name' },
        { title: '房间', dataIndex: 'room_number' },
        { title: '检查次数', dataIndex: 'inspection_count' },
        { title: '平均分', dataIndex: 'avg_score', scopedSlots: { customRender: 'avg_score' } },
        { title: '最低分', dataIndex: 'min_score' },
        { title: '最高分', dataIndex: 'max_score' }
      ],
      repairColumns: [
        { title: '楼栋', dataIndex: 'building_name' },
        { title: '房间', dataIndex: 'room_number' },
        { title: '报修总数', dataIndex: 'total_count' },
        { title: '待处理', dataIndex: 'pending_count' },
        { title: '处理中', dataIndex: 'processing_count' },
        { title: '已完成', dataIndex: 'completed_count' }
      ]
    }
  },
  mounted() {
    this.loadBuildings()
    this.loadDeptData()
    this.loadBuildingData()
    this.loadHygieneReport()
    this.loadRepairReport()
  },
  methods: {
    async loadBuildings() {
      this.buildings = await request.get('/buildings/buildings')
    },
    async loadDeptData() {
      this.deptData = await request.get('/statistics/department')
    },
    async loadBuildingData() {
      this.buildingData = await request.get('/statistics/accommodation')
    },
    async loadHygieneReport() {
      this.hygieneLoading = true
      try {
        const params = {}
        if (this.hygieneBuildingId) params.building_id = this.hygieneBuildingId
        if (this.hygieneDateRange && this.hygieneDateRange.length === 2) {
          params.start_date = this.hygieneDateRange[0].format('YYYY-MM-DD')
          params.end_date = this.hygieneDateRange[1].format('YYYY-MM-DD')
        }
        this.hygieneData = await request.get('/statistics/hygiene-report', { params })
      } finally {
        this.hygieneLoading = false
      }
    },
    async loadRepairReport() {
      this.repairLoading = true
      try {
        const params = {}
        if (this.repairBuildingId) params.building_id = this.repairBuildingId
        if (this.repairDateRange && this.repairDateRange.length === 2) {
          params.start_date = this.repairDateRange[0].format('YYYY-MM-DD')
          params.end_date = this.repairDateRange[1].format('YYYY-MM-DD')
        }
        this.repairData = await request.get('/statistics/repair-report', { params })
      } finally {
        this.repairLoading = false
      }
    },
    async exportStudents() {
      const data = await request.get('/statistics/export-students')
      this.downloadCSV(data, '学生信息.csv')
    },
    async exportHygiene() {
      const params = {}
      if (this.exportHygieneRange && this.exportHygieneRange.length === 2) {
        params.start_date = this.exportHygieneRange[0].format('YYYY-MM-DD')
        params.end_date = this.exportHygieneRange[1].format('YYYY-MM-DD')
      }
      const data = await request.get('/statistics/export-hygiene', { params })
      this.downloadCSV(data, '卫生检查记录.csv')
    },
    async exportRepairs() {
      const params = {}
      if (this.exportRepairRange && this.exportRepairRange.length === 2) {
        params.start_date = this.exportRepairRange[0].format('YYYY-MM-DD')
        params.end_date = this.exportRepairRange[1].format('YYYY-MM-DD')
      }
      const data = await request.get('/statistics/export-repairs', { params })
      this.downloadCSV(data, '报修记录.csv')
    },
    downloadCSV(data, filename) {
      if (!data || data.length === 0) {
        this.$message.warning('没有数据可导出')
        return
      }
      const headers = Object.keys(data[0])
      const csvContent = [
        headers.join(','),
        ...data.map(row => headers.map(h => `"${row[h] || ''}"`).join(','))
      ].join('\n')
      const blob = new Blob(['\ufeff' + csvContent], { type: 'text/csv;charset=utf-8;' })
      const link = document.createElement('a')
      link.href = URL.createObjectURL(blob)
      link.download = filename
      link.click()
    }
  }
}
</script>
