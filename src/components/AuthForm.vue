<script setup lang="ts">
import { t } from '../i18n'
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
        <h1>{{ t('dashboard') }}<span>.</span></h1>
        <p>{{ t('intro') }}</p>
      </div>
      <ArchiveArt />
      <div class="poster-bottom" aria-hidden="true"><div class="barcode"></div><span>IDX / WEB ARCHIVE</span></div>
    </section>
    <section class="auth-form">
      <div class="form-emblem"><Icon :name="creating ? 'layers' : 'key'" /></div>
      <h2>{{ creating ? t('createAccount') : t('welcome') }}</h2>
      <p class="form-subtitle">{{ creating ? t('setup') : t('signInHint') }}</p>
      <form @submit.prevent="submit">
        <label for="username">{{ t('username') }}</label>
        <div class="input-shell"><Icon name="user" /><input id="username" v-model.trim="username" autocomplete="username" maxlength="64" required :placeholder="t('enterUsername')" /></div>
        <label for="password">{{ t('password') }}</label>
        <div class="input-shell"><Icon name="lock" /><input id="password" v-model="password" :type="visible ? 'text' : 'password'" :autocomplete="creating ? 'new-password' : 'current-password'" required :placeholder="creating ? t('setPassword') : t('enterPassword')" /><button class="icon-btn" type="button" :aria-label="visible ? t('hidePassword') : t('showPassword')" @click="visible = !visible"><Icon :name="visible ? 'hidden' : 'eye'" /></button></div>
        <template v-if="creating">
          <label for="confirm-password">{{ t('confirmPassword') }}</label>
          <div class="input-shell">
            <Icon name="lock" />
            <input id="confirm-password" ref="confirmationInput" v-model="confirmation" :type="visible ? 'text' : 'password'" autocomplete="new-password" required :placeholder="t('repeatPassword')" :aria-invalid="mismatch" :aria-describedby="mismatch ? 'confirmation-error' : undefined" />
          </div>
          <p v-if="mismatch" id="confirmation-error" class="error" role="alert">{{ t('mismatch') }}</p>
        </template>
        <p v-if="error" class="error" role="alert">{{ error }}</p>
        <button class="primary auth-submit" :disabled="busy">{{ busy ? t('wait') : creating ? t('register') : t('login') }}<Icon name="arrow" /></button>
      </form>
      <div v-if="creating" class="auth-note"><Icon name="lock" />{{ t('single') }}</div>
    </section>
  </main>
</template>
