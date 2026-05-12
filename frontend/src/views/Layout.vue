<template>
  <a-layout style="min-height: 100vh">
    <a-layout-sider v-model="collapsed" collapsible>
      <div class="logo">
        <span v-if="!collapsed">宿舍管理系统</span>
        <span v-else>宿舍</span>
      </div>
      <a-menu theme="dark" :default-selected-keys="[currentKey]" mode="inline" @click="handleMenuClick">
        <a-menu-item key="dashboard">
          <a-icon type="home" />
          <span>首页</span>
        </a-menu-item>
        <a-sub-menu v-if="userRole === 'admin'" key="system">
          <span slot="title"><a-icon type="setting" /><span>系统管理</span></span>
          <a-menu-item key="users">用户管理</a-menu-item>
        </a-sub-menu>
        <a-sub-menu key="dorm">
          <span slot="title"><a-icon type="bank" /><span>宿舍管理</span></span>
          <a-menu-item v-if="canManage" key="buildings">楼栋管理</a-menu-item>
          <a-menu-item key="rooms">房间管理</a-menu-item>
        </a-sub-menu>
        <a-sub-menu v-if="canManage" key="student">
          <span slot="title"><a-icon type="team" /><span>学生管理</span></span>
          <a-menu-item key="students">学生信息</a-menu-item>
          <a-menu-item key="check-in">住宿管理</a-menu-item>
        </a-sub-menu>
        <a-menu-item key="hygiene">
          <a-icon type="skin" />
          <span>卫生管理</span>
        </a-menu-item>
        <a-menu-item key="repairs">
          <a-icon type="tool" />
          <span>报修管理</span>
        </a-menu-item>
        <a-menu-item key="visitors">
          <a-icon type="idcard" />
          <span>访客登记</span>
        </a-menu-item>
        <a-menu-item v-if="canManage" key="violations">
          <a-icon type="warning" />
          <span>违纪管理</span>
        </a-menu-item>
        <a-menu-item key="statistics">
          <a-icon type="bar-chart" />
          <span>数据统计</span>
        </a-menu-item>
      </a-menu>
    </a-layout-sider>
    <a-layout>
      <a-layout-header style="background: #fff; padding: 0 20px">
        <div style="display: flex; justify-content: space-between; align-items: center">
          <span style="font-size: 18px">{{ pageTitle }}</span>
          <div>
            <a-dropdown>
              <a class="ant-dropdown-link" @click.prevent>
                <a-icon type="user" /> {{ userName }} <a-icon type="down" />
              </a>
              <a-menu slot="overlay">
                <a-menu-item @click="handleChangePassword">
                  <a-icon type="key" /> 修改密码
                </a-menu-item>
                <a-menu-divider />
                <a-menu-item @click="handleLogout">
                  <a-icon type="logout" /> 退出登录
                </a-menu-item>
              </a-menu>
            </a-dropdown>
          </div>
        </div>
      </a-layout-header>
      <a-layout-content style="margin: 16px">
        <div style="padding: 24px; background: #fff; minHeight: 360px">
          <router-view />
        </div>
      </a-layout-content>
    </a-layout>
    <a-modal v-model="passwordVisible" title="修改密码" @ok="handlePasswordOk">
      <a-form :form="passwordForm">
        <a-form-item label="原密码">
          <a-input-password v-decorator="['oldPassword', { rules: [{ required: true, message: '请输入原密码' }] }]" />
        </a-form-item>
        <a-form-item label="新密码">
          <a-input-password v-decorator="['newPassword', { rules: [{ required: true, message: '请输入新密码' }] }]" />
        </a-form-item>
        <a-form-item label="确认密码">
          <a-input-password v-decorator="['confirmPassword', { rules: [{ required: true, message: '请确认新密码' }] }]" />
        </a-form-item>
      </a-form>
    </a-modal>
  </a-layout>
</template>

<script>
import request from '@/utils/request'

export default {
  name: 'Layout',
  data() {
    return {
      collapsed: false,
      passwordVisible: false,
      passwordForm: this.$form.createForm(this)
    }
  },
  computed: {
    currentKey() {
      return this.$route.name?.toLowerCase() || 'dashboard'
    },
    pageTitle() {
      return this.$route.meta?.title || '首页'
    },
    userName() {
      return this.$store.getters.userName
    },
    userRole() {
      return this.$store.getters.userRole
    },
    canManage() {
      return ['admin', 'manager'].includes(this.userRole)
    }
  },
  methods: {
    handleMenuClick({ key }) {
      this.$router.push(`/${key}`)
    },
    handleLogout() {
      this.$store.dispatch('logout')
      this.$router.push('/login')
    },
    handleChangePassword() {
      this.passwordVisible = true
      this.passwordForm.resetFields()
    },
    async handlePasswordOk() {
      this.passwordForm.validateFields(async (err, values) => {
        if (!err) {
          if (values.newPassword !== values.confirmPassword) {
            this.$message.error('两次密码输入不一致')
            return
          }
          try {
            await request.put('/auth/password', {
              oldPassword: values.oldPassword,
              newPassword: values.newPassword
            })
            this.$message.success('密码修改成功')
            this.passwordVisible = false
          } catch (error) {
            console.error(error)
          }
        }
      })
    }
  }
}
</script>

<style scoped>
.logo {
  height: 32px;
  margin: 16px;
  background: rgba(255, 255, 255, 0.2);
  border-radius: 6px;
  display: flex;
  justify-content: center;
  align-items: center;
  color: #fff;
  font-weight: bold;
}
.ant-dropdown-link {
  color: rgba(0, 0, 0, 0.65);
}
</style>
