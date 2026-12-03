<template>
    <Teleport to="body">
        <div
            class="bill-day-side-host"
            :class="edgeClass"
            :style="{ '--bill-day-panel-width': panelWidth }"
        >
            <div
                ref="panelRef"
                class="bill-day-side-panel"
                role="dialog"
                aria-modal="false"
                @click.stop
            >
                <header class="bill-day-popup-head">
                    <div class="bill-day-popup-date">{{ dateLabel }}</div>
                    <button type="button" class="bill-day-popup-x" aria-label="关闭" @click="emit('close')">
                        <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true">
                            <path
                                d="M2 2l8 8M10 2L2 10"
                                fill="none"
                                stroke="currentColor"
                                stroke-width="1.8"
                                stroke-linecap="round"
                            />
                        </svg>
                    </button>
                </header>

                <div class="bill-day-popup-sum">
                    <div class="sum-item">
                        <span class="sum-label">收入</span>
                        <span class="sum-value number" :class="day.sumIncome ? 'text-income' : 'text-invalid'">
                            {{ day.sumIncome ? `+${day.sumIncome.toFixed(moneyAccuracy)}` : '~' }}
                        </span>
                    </div>
                    <div class="sum-item">
                        <span class="sum-label">支出</span>
                        <span class="sum-value number" :class="day.sumOutput ? 'text-expense' : 'text-invalid'">
                            {{ day.sumOutput ? day.sumOutput.toFixed(moneyAccuracy) : '~' }}
                        </span>
                    </div>
                </div>

                <ul class="bill-day-popup-list">
                    <li
                        v-for="(item, index) in day.items"
                        :key="index"
                        :class="{ highlight: isHighlight(item) }"
                    >
                        <span class="name">{{ item.item }}</span>
                        <span class="price number" :class="item.price > 0 ? 'text-income' : 'text-expense'">
                            {{ item.price > 0 ? '+' : '' }}{{ item.price.toFixed(moneyAccuracy) }}
                        </span>
                    </li>
                    <li v-if="!day.items.length" class="empty">当日无明细</li>
                </ul>

                <footer class="bill-day-popup-actions">
                    <button type="button" class="btn-ghost" @click="emit('close')">关闭</button>
                    <button type="button" class="btn-primary" @click="openDiary">打开日记</button>
                </footer>
            </div>
        </div>
    </Teleport>
</template>

<script setup lang="ts">
import {computed, onMounted, onUnmounted, ref} from "vue"
import {useRouter} from "vue-router"
import {dateProcess} from "@/utility.ts"
import {useProjectStore} from "@/pinia/useProjectStore.ts"
import {EntityBillDay, EntityBillItem} from "@/view/Bill/Bill.ts"

const props = withDefaults(defineProps<{
    day: EntityBillDay
    /** 点进来的那条，弹窗里高亮 */
    focusItem?: EntityBillItem | null
    openMode?: 'detail' | 'edit'
    /** 相对屏幕：左侧 / 右侧留白弹出 */
    edge?: 'leading' | 'trailing'
}>(), {
    edge: 'trailing',
})

const emit = defineEmits<{
    close: []
}>()

const router = useRouter()
const moneyAccuracy = useProjectStore().moneyAccuracy
const panelRef = ref<HTMLElement | null>(null)

const edgeClass = computed(() => props.edge === 'leading' ? 'edge-leading' : 'edge-trailing')
const panelWidth = computed(() => {
    const host = typeof window === 'undefined' ? 800 : window.innerWidth
    return `${Math.min(360, Math.max(300, host * 0.4))}px`
})

const dateLabel = computed(() => {
    if (!props.day.date) return '账单明细'
    const {date, weekShort} = dateProcess(props.day.date)
    return `${date} ${weekShort}`
})

function isHighlight(item: EntityBillItem) {
    if (!props.focusItem) return false
    return item.item === props.focusItem.item
        && Math.abs(item.price - props.focusItem.price) < 1e-6
}

function openDiary() {
    const name = props.openMode === 'edit' ? 'Edit' : 'Detail'
    emit('close')
    router.push({name, params: {id: props.day.id}})
}

function onDocPointer(event: PointerEvent) {
    const target = event.target as HTMLElement | null
    if (!target) return
    if (panelRef.value?.contains(target)) return
    if (target.closest('[data-bill-day-trigger]')) return
    emit('close')
}

onMounted(() => {
    document.addEventListener('pointerdown', onDocPointer, true)
})

onUnmounted(() => {
    document.removeEventListener('pointerdown', onDocPointer, true)
})
</script>

<style lang="scss">
@use "../../scss/plugin" as *;

.bill-day-side-host{
    position: fixed;
    top: $height-navbar;
    right: 0;
    bottom: 0;
    left: 0;
    z-index: $z-header - 1;
    pointer-events: none;
    display: flex;
    padding: 12px 0;
    &.edge-leading{
        justify-content: flex-start;
        padding-left: 12px;
    }
    &.edge-trailing{
        justify-content: flex-end;
        padding-right: 12px;
    }
}
.bill-day-side-panel{
    pointer-events: auto;
    width: var(--bill-day-panel-width, 320px);
    max-width: calc(100vw - 24px);
    max-height: 100%;
    display: flex;
    flex-flow: column nowrap;
    overflow: hidden;
    border-radius: 12px;
    background: white;
    border: 1.5px solid $color-border;
    box-shadow: 0 10px 28px rgba(0, 0, 0, 0.16);
    color: $text-title;
}
.bill-day-side-host.edge-leading .bill-day-side-panel{
    box-shadow: 4px 2px 28px rgba(0, 0, 0, 0.16);
}
.bill-day-side-host.edge-trailing .bill-day-side-panel{
    box-shadow: -4px 2px 28px rgba(0, 0, 0, 0.16);
}
.bill-day-popup-head{
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 16px 18px 12px;
}
.bill-day-popup-date{
    flex: 1;
    min-width: 0;
    font-size: $fz-title;
    font-weight: bold;
    letter-spacing: 0.2px;
}
.bill-day-popup-x{
    flex: 0 0 auto;
    width: 32px;
    height: 32px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    border: 1px solid $color-border;
    border-radius: 50%;
    background: $bg-light;
    color: $text-title;
    cursor: pointer;
    &:hover{
        background: $color-border-light;
    }
}
.bill-day-popup-sum{
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 10px;
    margin: 0 18px 12px;
    padding: 12px;
    border-radius: $radius-mobile;
    background: $bg-lighter;
}
.sum-item{
    display: flex;
    flex-flow: column nowrap;
    gap: 4px;
}
.sum-label{
    font-size: $fz-small;
    color: $text-subtitle;
}
.sum-value{
    font-size: $fz-main;
    font-weight: bold;
    font-family: "JetBrainsMonoDiary", sans-serif;
}
.bill-day-popup-list{
    flex: 1 1 auto;
    min-height: 0;
    overflow: auto;
    margin: 0;
    padding: 2px 10px 6px;
    list-style: none;
    li{
        display: flex;
        align-items: baseline;
        gap: 10px;
        padding: 10px 12px;
        margin: 0 4px;
        border-radius: 8px;
        font-size: $fz-small;
        line-height: 1.35;
        &.highlight{
            background: $yellow;
            color: $text-title;
        }
        .name{
            flex: 1;
            min-width: 0;
            overflow: hidden;
            text-overflow: ellipsis;
            white-space: nowrap;
        }
        .price{
            flex-shrink: 0;
            font-family: "JetBrainsMonoDiary", sans-serif;
            font-size: $fz-small;
        }
        &.empty{
            justify-content: center;
            color: $text-label;
            padding: 10px 6px;
        }
    }
}
.bill-day-popup-actions{
    display: flex;
    justify-content: stretch;
    gap: 10px;
    padding: 12px 18px 16px;
    border-top: 1px solid $color-border-light;
    button{
        flex: 1;
        min-width: 0;
        height: 40px;
        padding: 0 14px;
        border-radius: 8px;
        font-size: $fz-main;
        cursor: pointer;
    }
    .btn-ghost{
        border: 1.5px solid $color-border;
        background: $bg-light;
        color: $text-title;
        font-weight: 600;
        &:hover{
            border-color: $text-label;
        }
    }
    .btn-primary{
        border: 0;
        background: $yellow;
        color: $text-title;
        font-weight: bold;
        &:hover{
            filter: brightness(0.96);
        }
    }
}

@media (prefers-color-scheme: dark) {
    .bill-day-side-panel{
        background: $dark-bg-dark;
        color: $dark-text-title;
        border-color: $dark-border;
        box-shadow: 0 10px 28px rgba(0, 0, 0, 0.45);
    }
    .bill-day-popup-x{
        background: $dark-bg;
        color: $dark-text-title;
        border-color: $dark-border;
        &:hover{
            background: $dark-border;
        }
    }
    .bill-day-popup-sum{
        background: $dark-bg;
    }
    .sum-label{
        color: $dark-text;
    }
    .bill-day-popup-list li.highlight{
        background: $yellow;
        color: $text-title;
    }
    .bill-day-popup-actions{
        border-top-color: $dark-border;
        .btn-ghost{
            background: $dark-bg;
            border-color: $dark-border;
            color: $dark-text-title;
        }
    }
}
</style>
