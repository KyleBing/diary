<template>
    <div class="header-layout-editor">
        <div class="setup-card-title">
            <h3>顶栏功能</h3>
            <div class="desc mt-1">
                配置网页顶栏显示哪些功能。手机与 PC 分开保存到个人资料（webHeaderLayouts），不影响 iOS。
                菜单、搜索、添加固定常在。
            </div>
        </div>

        <div class="device-tabs">
            <button
                type="button"
                :class="['device-tab', {active: editingDevice === 'mobile'}]"
                @click="editingDevice = 'mobile'"
            >手机</button>
            <button
                type="button"
                :class="['device-tab', {active: editingDevice === 'pc'}]"
                @click="editingDevice = 'pc'"
            >PC</button>
        </div>

        <div class="header-preview" :class="editingDevice">
            <div class="preview-fixed">
                <img :src="SVG_ICONS.tab_icons.menu" alt="菜单" class="preview-icon">
                <img :src="SVG_ICONS.tab_icons.search" alt="搜索" class="preview-icon">
            </div>

            <div
                class="drop-zone"
                :class="{active: hoverTarget === 'left'}"
                @dragover.prevent="onDragOver('left')"
                @dragleave="onDragLeave('left')"
                @drop.prevent="onDrop('left')"
            >
                <template v-if="layout.left.length">
                    <div
                        v-for="(feature, index) in layout.left"
                        :key="`left-${feature}`"
                        class="preview-chip"
                        draggable="true"
                        @dragstart="onDragStart(feature, 'left', index)"
                        @dragend="onDragEnd"
                    >
                        <img :src="featureIcon(feature)" :alt="featureTitle(feature)">
                        <span>{{ featureTitle(feature) }}</span>
                    </div>
                </template>
                <div v-else class="drop-placeholder">左侧</div>
            </div>

            <div v-if="editingDevice === 'mobile'" class="preview-logo">
                <img :src="SVG_ICONS.logo_icons.logo" alt="Logo">
            </div>

            <div
                class="drop-zone"
                :class="{active: hoverTarget === 'right'}"
                @dragover.prevent="onDragOver('right')"
                @dragleave="onDragLeave('right')"
                @drop.prevent="onDrop('right')"
            >
                <template v-if="layout.right.length">
                    <div
                        v-for="(feature, index) in layout.right"
                        :key="`right-${feature}`"
                        class="preview-chip"
                        draggable="true"
                        @dragstart="onDragStart(feature, 'right', index)"
                        @dragend="onDragEnd"
                    >
                        <img :src="featureIcon(feature)" :alt="featureTitle(feature)">
                        <span>{{ featureTitle(feature) }}</span>
                    </div>
                </template>
                <div v-else class="drop-placeholder">右侧</div>
            </div>

            <div class="preview-fixed">
                <img :src="SVG_ICONS.tab_icons.add" alt="添加" class="preview-icon">
            </div>
        </div>

        <div class="palette-title">可用功能</div>
        <div
            class="palette"
            :class="{active: hoverTarget === 'palette'}"
            @dragover.prevent="onDragOver('palette')"
            @dragleave="onDragLeave('palette')"
            @drop.prevent="onDrop('palette')"
        >
            <div
                v-for="feature in unused"
                :key="feature"
                class="palette-chip"
                draggable="true"
                @dragstart="onDragStart(feature, 'palette')"
                @dragend="onDragEnd"
            >
                <img :src="featureIcon(feature)" :alt="featureTitle(feature)">
                <span>{{ featureTitle(feature) }}</span>
            </div>
            <div v-if="!unused.length" class="drop-placeholder">已全部加入顶栏；拖回此处可移除</div>
        </div>

        <div class="btn-list mt-2">
            <button type="button" class="btn btn-default" :disabled="saving" @click="resetDefaults">恢复默认</button>
        </div>
        <div class="desc mt-1" v-if="hint">{{ hint }}</div>
    </div>
</template>

<script lang="ts" setup>
import {computed, onMounted, ref, watch} from "vue"
import SVG_ICONS from "@/assets/icons/SVG_ICONS"
import {useUserConfigStore} from "@/pinia/useUserConfigStore"
import {
    insertWebHeaderFeature,
    removeWebHeaderFeature,
    unusedWebHeaderFeatures,
    WEB_HEADER_DEFAULTS,
    WEB_HEADER_FEATURE_META,
    WebHeaderFeature,
    WebHeaderLayout,
    WebHeaderLayouts,
    WebHeaderSide,
} from "@/entity/WebHeaderLayout"
import {popMessage} from "@/utility"

type DeviceKind = 'mobile' | 'pc'
type DropTarget = WebHeaderSide | 'palette'

const userConfigStore = useUserConfigStore()
const editingDevice = ref<DeviceKind>('mobile')
const draft = ref<WebHeaderLayouts>(structuredClone(WEB_HEADER_DEFAULTS))
const saving = ref(false)
const hint = ref('')
const dragFeature = ref<WebHeaderFeature | null>(null)
const hoverTarget = ref<DropTarget | null>(null)

const layout = computed(() =>
    editingDevice.value === 'mobile' ? draft.value.mobile : draft.value.pc
)

const unused = computed(() => unusedWebHeaderFeatures(layout.value))

onMounted(() => {
    draft.value = structuredClone(userConfigStore.webHeaderLayouts)
})

watch(
    () => userConfigStore.webHeaderLayouts,
    (value) => {
        if (saving.value) return
        draft.value = structuredClone(value)
    },
    {deep: true},
)

function featureTitle(feature: WebHeaderFeature) {
    return WEB_HEADER_FEATURE_META[feature]?.title || feature
}

function featureIcon(feature: WebHeaderFeature) {
    const key = WEB_HEADER_FEATURE_META[feature]?.iconKey || 'others'
    return (SVG_ICONS.tab_icons as Record<string, string>)[key] || SVG_ICONS.tab_icons.others
}

function setLayout(next: WebHeaderLayout) {
    if (editingDevice.value === 'mobile') {
        draft.value = {...draft.value, mobile: next}
    } else {
        draft.value = {...draft.value, pc: next}
    }
}

function onDragStart(feature: WebHeaderFeature, _from: DropTarget, _index?: number) {
    dragFeature.value = feature
}

function onDragEnd() {
    dragFeature.value = null
    hoverTarget.value = null
}

function onDragOver(target: DropTarget) {
    hoverTarget.value = target
}

function onDragLeave(target: DropTarget) {
    if (hoverTarget.value === target) hoverTarget.value = null
}

async function onDrop(target: DropTarget) {
    const feature = dragFeature.value
    hoverTarget.value = null
    dragFeature.value = null
    if (!feature) return

    if (target === 'palette') {
        setLayout(removeWebHeaderFeature(layout.value, feature))
    } else {
        setLayout(insertWebHeaderFeature(layout.value, feature, target, layout.value[target].length))
    }
    await persist()
}

async function resetDefaults() {
    if (editingDevice.value === 'mobile') {
        draft.value = {...draft.value, mobile: structuredClone(WEB_HEADER_DEFAULTS.mobile)}
    } else {
        draft.value = {...draft.value, pc: structuredClone(WEB_HEADER_DEFAULTS.pc)}
    }
    await persist()
}

async function persist() {
    saving.value = true
    hint.value = '保存中…'
    try {
        await userConfigStore.saveConfigJson({webHeaderLayouts: draft.value})
        hint.value = '已保存'
        popMessage('success', '顶栏布局已保存')
    } catch (err: any) {
        hint.value = ''
        popMessage('danger', err?.message || '保存失败')
    } finally {
        saving.value = false
    }
}
</script>

<style scoped lang="scss">
@use "../../scss/plugin" as *;

.header-layout-editor {
  .setup-card-title {
    font-size: 16px;
    margin-bottom: 12px;
    color: $text-menu-first;

    h3 {
      margin: 0;
      font-size: 16px;
      font-weight: bold;
      color: $text-menu-first;
    }

    .desc {
      font-size: 12px;
      color: $text-menu-second;
      line-height: 1.5;
    }
  }

  .device-tabs {
    display: flex;
    gap: 8px;
    margin: 12px 0 14px;
  }

  .device-tab {
    appearance: none;
    border: none;
    border-radius: 8px;
    padding: 8px 14px;
    font-size: 13px;
    font-weight: 600;
    cursor: pointer;
    color: white;
    background: rgba(255, 255, 255, 0.16);

    &.active {
      color: #232323;
      background: rgba($color-main, 0.92);
    }
  }

  .header-preview {
    display: flex;
    align-items: stretch;
    gap: 6px;
    min-height: 56px;
    padding: 8px;
    border-radius: 10px;
    background: rgba(0, 0, 0, 0.28);
    border: 1px solid rgba(255, 255, 255, 0.12);

    &.mobile {
      max-width: 420px;
    }
  }

  .preview-fixed {
    display: flex;
    align-items: center;
    gap: 2px;
    flex-shrink: 0;
  }

  .preview-icon {
    width: 28px;
    height: 28px;
    opacity: 0.85;
  }

  .preview-logo {
    display: flex;
    align-items: center;
    justify-content: center;
    flex: 0 0 36px;

    img {
      width: 28px;
      height: 28px;
    }
  }

  .drop-zone {
    flex: 1;
    min-width: 72px;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
    padding: 6px;
    border-radius: 8px;
    border: 1px dashed rgba(255, 255, 255, 0.22);
    transition: background 0.15s ease, border-color 0.15s ease;

    &.active {
      border-color: $color-main;
      background: rgba($color-main, 0.12);
    }
  }

  .drop-placeholder {
    font-size: 12px;
    color: $text-menu-second;
    padding: 4px 2px;
  }

  .preview-chip,
  .palette-chip {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 4px 8px 4px 4px;
    border-radius: 8px;
    background: rgba(255, 255, 255, 0.1);
    cursor: grab;
    user-select: none;

    img {
      width: 22px;
      height: 22px;
    }

    span {
      font-size: 12px;
      color: $text-menu-first;
      white-space: nowrap;
    }

    &:active {
      cursor: grabbing;
    }
  }

  .palette-title {
    margin-top: 18px;
    margin-bottom: 8px;
    font-size: 15px;
    font-weight: bold;
    color: white;
  }

  .palette {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    min-height: 48px;
    padding: 10px;
    border-radius: 10px;
    border: 1px dashed rgba(255, 255, 255, 0.18);

    &.active {
      border-color: $color-main;
      background: rgba($color-main, 0.08);
    }
  }

  .btn-list {
    display: flex;
    gap: 10px;
  }

  .btn-default {
    background: transparent;
    color: $color-main;
    border: 1px solid rgba($color-main, 0.45);
  }
}
</style>
