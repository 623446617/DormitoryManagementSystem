<template>
  <div>
    <a-tabs default-active-key="1">
      <a-tab-pane key="1" tab="入住登记">
        <a-form :form="checkInForm" :label-col="{ span: 4 }" :wrapper-col="{ span: 16 }">
          <a-form-item label="选择学生">
            <a-select v-decorator="['student_id', { rules: [{ required: true }] }]" show-search :filter-option="filterOption" placeholder="搜索学号或姓名">
              <a-select-option v-for="s in availableStudents" :key="s.id" :value="s.id">{{ s.student_no }} - {{ s.name }}</a-select-option>
            </a-select>
          </a-form-item>
          <a-form-item label="选择床位">
            <a-cascader v-decorator="['bed_path', { rules: [{ required: true }] }]" :options="bedOptions" placeholder="选择楼栋/房间/床位" />
          </a-form-item>
          <a-form-item label="备注">
            <a-textarea v-decorator="['remark']" :rows="2" />
          </a-form-item>
          <a-form-item :wrapper-col="{ offset: 4, span: 16 }">
            <a-button type="primary" @click="handleCheckIn">办理入住</a-button>
          </a-form-item>
        </a-form>
      </a-tab-pane>
      <a-tab-pane key="2" tab="调宿登记">
        <a-form :form="changeForm" :label-col="{ span: 4 }" :wrapper-col="{ span: 16 }">
          <a-form-item label="选择学生">
            <a-select v-decorator="['student_id', { rules: [{ required: true }] }]" show-search :filter-option="filterOption" placeholder="搜索学号或姓名" @change="handleStudentChange">
              <a-select-option v-for="s in checkedInStudents" :key="s.id" :value="s.id">{{ s.student_no }} - {{ s.name }} ({{ s.building_name }} {{ s.room_number }})</a-select-option>
            </a-select>
          </a-form-item>
          <a-form-item label="当前床位">
            <a-input :value="currentBed" readonly />
          </a-form-item>
          <a-form-item label="新床位">
            <a-cascader v-decorator="['new_bed_path', { rules: [{ required: true }] }]" :options="bedOptions" placeholder="选择楼栋/房间/床位" />
          </a-form-item>
          <a-form-item label="备注">
            <a-textarea v-decorator="['remark']" :rows="2" />
          </a-form-item>
          <a-form-item :wrapper-col="{ offset: 4, span: 16 }">
            <a-button type="primary" @click="handleChange">办理调宿</a-button>
          </a-form-item>
        </a-form>
      </a-tab-pane>
      <a-tab-pane key="3" tab="退宿登记">
        <a-form :form="checkOutForm" :label-col="{ span: 4 }" :wrapper-col="{ span: 16 }">
          <a-form-item label="选择学生">
            <a-select v-decorator="['student_id', { rules: [{ required: true }] }]" show-search :filter-option="filterOption" placeholder="搜索学号或姓名">
              <a-select-option v-for="s in checkedInStudents" :key="s.id" :value="s.id">{{ s.student_no }} - {{ s.name }} ({{ s.building_name }} {{ s.room_number }})</a-select-option>
            </a-select>
          </a-form-item>
          <a-form-item label="备注">
            <a-textarea v-decorator="['remark']" :rows="2" />
          </a-form-item>
          <a-form-item :wrapper-col="{ offset: 4, span: 16 }">
            <a-button type="primary" danger @click="handleCheckOut">办理退宿</a-button>
          </a-form-item>
        </a-form>
      </a-tab-pane>
      <a-tab-pane key="4" tab="记录查询">
        <a-table :columns="recordColumns" :data-source="records" :loading="recordLoading" row-key="id">
          <template #type="text">
            <a-tag v-if="text === 'check_in'" color="green">入住</a-tag>
            <a-tag v-else-if="text === 'change'" color="blue">调宿</a-tag>
            <a-tag v-else color="orange">退宿</a-tag>
          </template>
        </a-table>
      </a-tab-pane>
    </a-tabs>
  </div>
</template>

<script>
import request from '@/utils/request'

export default {
  name: 'CheckIn',
  data() {
    return {
      students: [],
      beds: [],
      records: [],
      recordLoading: false,
      currentBed: '',
      checkInForm: this.$form.createForm(this),
      changeForm: this.$form.createForm(this),
      checkOutForm: this.$form.createForm(this),
      recordColumns: [
        { title: '学号', dataIndex: 'student_no' },
        { title: '姓名', dataIndex: 'student_name' },
        { title: '类型', dataIndex: 'type', scopedSlots: { customRender: 'type' } },
        { title: '楼栋', dataIndex: 'building_name' },
        { title: '房间', dataIndex: 'room_number' },
        { title: '床位', dataIndex: 'bed_number' },
        { title: '时间', dataIndex: 'check_in_time' },
        { title: '备注', dataIndex: 'remark' }
      ]
    }
  },
  computed: {
    availableStudents() {
      return this.students.filter(s => s.status === 'not_checked_in')
    },
    checkedInStudents() {
      return this.students.filter(s => s.status === 'checked_in')
    },
    bedOptions() {
      const buildingMap = {}
      this.beds.forEach(bed => {
        if (!buildingMap[bed.building_id]) {
          buildingMap[bed.building_id] = {
            value: bed.building_id,
            label: bed.building_name,
            children: {}
          }
        }
        if (!buildingMap[bed.building_id].children[bed.room_id]) {
          buildingMap[bed.building_id].children[bed.room_id] = {
            value: bed.room_id,
            label: bed.room_number,
            children: []
          }
        }
        buildingMap[bed.building_id].children[bed.room_id].children.push({
          value: bed.id,
          label: `床位${bed.bed_number}`
        })
      })
      return Object.values(buildingMap).map(b => ({
        ...b,
        children: Object.values(b.children)
      }))
    }
  },
  mounted() {
    this.loadStudents()
    this.loadBeds()
    this.loadRecords()
  },
  methods: {
    async loadStudents() {
      this.students = await request.get('/students/students')
    },
    async loadBeds() {
      this.beds = await request.get('/buildings/beds', { params: { status: 'empty' } })
    },
    async loadRecords() {
      this.recordLoading = true
      try {
        this.records = await request.get('/students/check-in-records')
      } finally {
        this.recordLoading = false
      }
    },
    filterOption(input, option) {
      return option.componentOptions.children[0].text.toLowerCase().indexOf(input.toLowerCase()) >= 0
    },
    handleStudentChange(value) {
      const student = this.students.find(s => s.id === value)
      if (student) {
        this.currentBed = `${student.building_name} ${student.room_number} 床位${student.bed_number}`
      }
    },
    handleCheckIn() {
      this.checkInForm.validateFields(async (err, values) => {
        if (!err) {
          try {
            await request.post('/students/check-in', {
              student_id: values.student_id,
              bed_id: values.bed_path[2],
              remark: values.remark
            })
            this.$message.success('入住成功')
            this.checkInForm.resetFields()
            this.loadStudents()
            this.loadBeds()
            this.loadRecords()
          } catch (error) {
            console.error(error)
          }
        }
      })
    },
    handleChange() {
      this.changeForm.validateFields(async (err, values) => {
        if (!err) {
          try {
            await request.post('/students/change-room', {
              student_id: values.student_id,
              new_bed_id: values.new_bed_path[2],
              remark: values.remark
            })
            this.$message.success('调宿成功')
            this.changeForm.resetFields()
            this.currentBed = ''
            this.loadStudents()
            this.loadBeds()
            this.loadRecords()
          } catch (error) {
            console.error(error)
          }
        }
      })
    },
    handleCheckOut() {
      this.checkOutForm.validateFields(async (err, values) => {
        if (!err) {
          try {
            await request.post('/students/check-out', {
              student_id: values.student_id,
              remark: values.remark
            })
            this.$message.success('退宿成功')
            this.checkOutForm.resetFields()
            this.loadStudents()
            this.loadBeds()
            this.loadRecords()
          } catch (error) {
            console.error(error)
          }
        }
      })
    }
  }
}
</script>
