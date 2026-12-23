<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import axios from 'axios'
import { api, errorMessage, type AuthPage } from '../api'
import ArchiveArt from './ArchiveArt.vue'
import Icon from './Icon.vue'
const props = defineProps<{ page: AuthPage }>()
const emit = defineEmits<{ success: [username: string], registered: [] }>()
const creating = computed(() => props.page === 'register')
const username = ref('')
const password = ref('')
const confirmation = ref('')
const confirmationInput = ref<HTMLInputElement>()
const checkedConfirmation = ref(false)
const mismatch = computed(() => checkedConfirmation.value && password.value !== confirmation.value)
const visible = ref(false)
const busy = ref(false)
const error = ref('')
watch(() => props.page, () => {
  password.value = ''
  confirmation.value = ''
  checkedConfirmation.value = false
  visible.value = false
})
async function submit() {
  if (busy.value) return
  error.value = ''
  if (creating.value) {
    checkedConfirmation.value = true
    if (mismatch.value) {
      confirmationInput.value?.focus()
      return
    }
  }
  busy.value = true
  try {
    const { data } = await api.post('/auth/' + props.page, {
      username: username.value,
      password: password.value,
      confirmPassword: creating.value ? confirmation.value : undefined,
    })
    emit('success', data.username)
  } catch (e) {
    error.value = errorMessage(e)
    if (axios.isAxiosError(e) && e.response?.status === 409) emit('registered')
  } finally { busy.value = false }
}
</script>
<template>
  <main class="auth-layout">
    <section class="poster">
      <div class="poster-ruler" aria-hidden="true"></div>
      <div class="poster-title"><div class="poster-kicker" lang="en"><i></i> PERSONAL DIRECTORY</div>
        <h1>个人导航台<span>.</span></h1>
        <p>收藏常用网站，按分类整理，随时检索。</p>
      </div>
      <ArchiveArt />
      <div class="poster-bottom" aria-hidden="true"><div class="barcode"></div><span>IDX / WEB ARCHIVE</span></div>
    </section>
    <section class="auth-form">
      <div class="form-emblem"><Icon :name="creating ? 'layers' : 'key'" /></div>
      <h2>{{ creating ? '创建个人账户' : '欢迎回来' }}</h2>
      <p class="form-subtitle">{{ creating ? '首次使用，设置你的专属导航台账户。' : '登录账户，打开你的个人导航台。' }}</p>
      <form @submit.prevent="submit">
        <label for="username">用户名</label>
        <div class="input-shell"><Icon name="user" /><input id="username" v-model.trim="username" autocomplete="username" maxlength="64" required placeholder="输入用户名" /></div>
        <label for="password">密码</label>
        <div class="input-shell"><Icon name="lock" /><input id="password" v-model="password" :type="visible ? 'text' : 'password'" :autocomplete="creating ? 'new-password' : 'current-password'" required :placeholder="creating ? '设置密码' : '输入密码'" /><button class="icon-btn" type="button" :aria-label="visible ? '隐藏密码' : '显示密码'" @click="visible = !visible"><Icon :name="visible ? 'hidden' : 'eye'" /></button></div>
        <template v-if="creating">
          <label for="confirm-password">确认密码</label>
          <div class="input-shell">
            <Icon name="lock" />
            <input id="confirm-password" ref="confirmationInput" v-model="confirmation" :type="visible ? 'text' : 'password'" autocomplete="new-password" required placeholder="再次输入密码" :aria-invalid="mismatch" :aria-describedby="mismatch ? 'confirmation-error' : undefined" />
          </div>
          <p v-if="mismatch" id="confirmation-error" class="error" role="alert">两次输入的密码不一致</p>
        </template>
        <p v-if="error" class="error" role="alert">{{ error }}</p>
        <button class="primary auth-submit" :disabled="busy">{{ busy ? '请稍候…' : creating ? '创建账户' : '登录' }}<Icon name="arrow" /></button>
      </form>
      <div v-if="creating" class="auth-note"><Icon name="lock" />此导航台仅支持一个账户，注册后将关闭入口。</div>
    </section>
  </main>
</template>
