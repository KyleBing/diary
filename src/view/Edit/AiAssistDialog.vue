<template>
    <Teleport to="body">
        <div v-if="modelValue" class="ai-assist-overlay fadeIn animated-fast">
            <div class="ai-assist-dialog" role="dialog" aria-modal="true" aria-labelledby="ai-assist-title">
                <div class="ai-assist-header">
                    <div id="ai-assist-title" class="ai-assist-title">AI 处理</div>
                    <div class="ai-assist-model">{{ modelName }}</div>
                </div>
                <div class="ai-assist-body">
                    <div class="ai-assist-presets">
                        <button
                            v-for="item in presets"
                            :key="item"
                            type="button"
                            class="ai-assist-preset"
                            :disabled="isProcessing"
                            @click="instruction = item"
                        >{{ item }}</button>
                    </div>
                    <textarea
                        ref="refInstruction"
                        v-model="instruction"
                        class="ai-assist-input"
                        rows="4"
                        :disabled="isProcessing"
                        placeholder="写下你想让 AI 做的事，例如：润色文字、精简内容、改成更顺的标题"
                        @keydown.meta.enter.prevent="submit"
                        @keydown.ctrl.enter.prevent="submit"
                    ></textarea>
                    <div class="ai-assist-hint">会把当前标题和内容一起发给 AI。写回后可继续处理，也可恢复到处理前的原文。</div>
                    <div v-if="errorMessage" class="ai-assist-error">{{ errorMessage }}</div>
                </div>
                <div class="ai-assist-footer">
                    <button type="button" class="ai-assist-btn cancel" :disabled="isProcessing" @click="close">取消</button>
                    <button
                        type="button"
                        class="ai-assist-btn confirm"
                        :disabled="isProcessing || !instruction.trim()"
                        @click="submit"
                    >{{ isProcessing ? '处理中...' : '开始处理' }}</button>
                </div>
            </div>
            <div class="mask" @click="close"></div>
        </div>
    </Teleport>
</template>

<script lang="ts" setup>
import {computed, nextTick, ref, watch} from "vue"
import {processDiaryWithAi} from "@/api/aiApi"
import {useUserConfigStore} from "@/pinia/useUserConfigStore"

const props = defineProps<{
    modelValue: boolean
    title: string
    content: string
}>()

const emit = defineEmits<{
    'update:modelValue': [value: boolean]
    applied: [payload: {title: string, content: string}]
}>()

const userConfigStore = useUserConfigStore()
const presets = ['润色文字', '精简内容', '扩写细节', '修正错别字']
const instruction = ref('')
const isProcessing = ref(false)
const errorMessage = ref('')
const refInstruction = ref<HTMLTextAreaElement | null>(null)
const abortController = ref<AbortController | null>(null)

const modelName = computed(() => userConfigStore.aiConfig.model)

watch(() => props.modelValue, async (open) => {
    if (open) {
        instruction.value = ''
        errorMessage.value = ''
        await nextTick()
        refInstruction.value?.focus()
        window.addEventListener('keydown', onKeydown)
    } else {
        window.removeEventListener('keydown', onKeydown)
        abortController.value?.abort()
        abortController.value = null
        isProcessing.value = false
    }
})

function onKeydown(event: KeyboardEvent) {
    if (event.key === 'Escape') {
        event.preventDefault()
        close()
    }
}

function close() {
    if (isProcessing.value) {
        abortController.value?.abort()
    }
    emit('update:modelValue', false)
}

async function submit() {
    const text = instruction.value.trim()
    if (!text || isProcessing.value) return
    if (!userConfigStore.isAiConfigured) {
        errorMessage.value = '请先在系统设置中配置 AI'
        return
    }

    isProcessing.value = true
    errorMessage.value = ''
    abortController.value = new AbortController()
    try {
        const result = await processDiaryWithAi({
            config: userConfigStore.aiConfig,
            instruction: text,
            title: props.title,
            content: props.content,
            signal: abortController.value.signal,
        })
        emit('applied', result)
        emit('update:modelValue', false)
        instruction.value = ''
    } catch (err) {
        if (err instanceof Error && (err.name === 'CanceledError' || err.name === 'AbortError')) {
            return
        }
        errorMessage.value = err instanceof Error ? err.message : 'AI 处理失败'
    } finally {
        isProcessing.value = false
        abortController.value = null
    }
}
</script>

<style lang="scss">
@use "sass:color" as color;
@use "../../scss/plugin" as *;

.ai-assist-overlay {
  z-index: $z-toast;
  position: fixed;
  inset: 0;
}

.ai-assist-dialog {
  z-index: $z-toast;
  position: fixed;
  left: 50%;
  top: 50%;
  width: min(460px, calc(100vw - 24px));
  transform: translate(-50%, -50%);
  overflow: hidden;
  border: 1px solid $toast-border-color;
  border-radius: 10px;
  background: $bg-main;
  color: white;
  box-shadow: 0 16px 40px rgba(0, 0, 0, 0.28);
}

.ai-assist-header {
  padding: 18px 20px 8px;
}

.ai-assist-title {
  font-size: $fz-title;
  font-weight: bold;
  color: $color-main;
}

.ai-assist-model {
  margin-top: 4px;
  font-size: 12px;
  color: $text-menu-second;
}

.ai-assist-body {
  padding: 8px 20px 16px;
}

.ai-assist-presets {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 10px;
}

.ai-assist-preset {
  appearance: none;
  border: 1px solid color.adjust($color-main, $alpha: -0.45);
  background: rgba($color-main, 0.12);
  color: $color-main;
  border-radius: 999px;
  padding: 4px 10px;
  font-size: 12px;
  cursor: pointer;

  &:hover:not(:disabled) {
    background: $color-main;
    color: #232323;
  }

  &:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }
}

.ai-assist-input {
  width: 100%;
  box-sizing: border-box;
  min-height: 110px;
  resize: vertical;
  border: 1px solid $color-border-menu;
  border-radius: 8px;
  background: $bg-menu;
  color: white;
  padding: 10px 12px;
  font-size: 14px;
  line-height: 1.5;

  &:focus {
    outline: none;
    border-color: $color-main;
    box-shadow: 0 0 0 2px rgba($color-main, 0.35);
  }
}

.ai-assist-hint {
  margin-top: 8px;
  font-size: 12px;
  color: $text-menu-second;
  line-height: 1.5;
}

.ai-assist-error {
  margin-top: 8px;
  font-size: 12px;
  color: $red;
  line-height: 1.5;
}

.ai-assist-footer {
  display: flex;
  border-top: 1px solid $toast-border-color;
}

.ai-assist-btn {
  flex: 1;
  appearance: none;
  border: none;
  background: transparent;
  color: white;
  padding: 12px 10px;
  font-size: 14px;
  cursor: pointer;

  &.confirm {
    border-left: 1px solid $toast-border-color;
    color: $color-main;
    font-weight: bold;
  }

  &:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }

  &:not(:disabled):active {
    background: $toast-border-color;
  }
}

@media (prefers-color-scheme: dark) {
  .ai-assist-dialog {
    background: $dark-bg-main;
    border-color: $dark-border;
  }

  .ai-assist-footer,
  .ai-assist-btn.confirm {
    border-color: $dark-border;
  }
}
</style>
