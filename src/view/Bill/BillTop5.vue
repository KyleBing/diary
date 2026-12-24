<template>
    <div class="summary">
        <div class="title">{{title}}</div>
        <div class="bill-list">
            <div
                :class="['bill-list-item', {filtered: item.isFiltered, selected: isSelected(item)}]"
                v-for="(item, index) in modelTop5"
                :key="index"
                @click="changeCurrentState(item)"
            >
                <div
                    class="name link"
                    data-bill-day-trigger
                    @click.stop="event => openPopup(item, event)"
                >{{item.item}}</div>
                <!-- 名称与金额之间的引导虚线，不穿过文字 -->
                <i class="leader" aria-hidden="true"></i>
                <div class="price">{{item.price.toFixed(projectStore.moneyAccuracy)}}</div>
            </div>
        </div>
        <BillDayPopup
            v-if="popupDay"
            :day="popupDay"
            :focus-item="popupFocus"
            :edge="popupEdge"
            open-mode="edit"
            @close="closePopup"
        />
    </div>
</template>


<script setup lang="ts">
import {ref} from "vue";
import {EntityBillDay, EntityBillMonth, EntityBillTop5Item} from "@/view/Bill/Bill.ts";
import {findDiaryDayForTop5Item} from "@/view/Bill/billNavigation.ts";
import {popMessage} from "@/utility.ts";
import {useProjectStore} from "@/pinia/useProjectStore.ts";
import BillDayPopup from "@/view/Bill/BillDayPopup.vue";

const projectStore = useProjectStore();

const modelTop5 = defineModel<Array<EntityBillTop5Item>>()

const props = defineProps<{
    title: string
    monthData?: EntityBillMonth
}>()

const popupDay = ref<EntityBillDay | null>(null)
const popupFocus = ref<EntityBillTop5Item | null>(null)
const popupEdge = ref<'leading' | 'trailing'>('trailing')

function changeCurrentState(billItem: EntityBillTop5Item){
    billItem.isFiltered = !billItem.isFiltered
}

function isSelected(item: EntityBillTop5Item) {
    if (!popupFocus.value) return false
    return item.item === popupFocus.value.item
        && Math.abs(item.price - popupFocus.value.price) < 1e-6
}

function openPopup(item: EntityBillTop5Item, event: MouseEvent) {
    if (!props.monthData) {
        popMessage('warning', '未找到对应账单日记')
        return
    }
    const day = findDiaryDayForTop5Item(props.monthData, item)
    if (!day) {
        popMessage('warning', '未找到对应账单日记')
        return
    }
    popupEdge.value = event.clientX < window.innerWidth * 0.5 ? 'trailing' : 'leading'
    popupFocus.value = item
    popupDay.value = day
}

function closePopup() {
    popupDay.value = null
    popupFocus.value = null
}

</script>



<style scoped lang="scss">
@use "../../scss/plugin" as *;
.summary{
    padding: 10px 15px;
    color: $text-content;
}
.title{
    font-size: $fz-small;
    margin-bottom: 5px;
    font-weight: bold;
}
.bill-list{
    .bill-list-item{
        cursor: pointer;
        @extend .btn-like;
        margin-bottom: 3px;
        font-size: $fz-small;
        display: flex;
        justify-content: space-between;
        align-items: center;
        position: relative;
        border-radius: 6px;
        padding: 2px 6px;
        &.filtered{
            text-decoration: line-through;
        }
        &.selected{
            background: $yellow;
            color: $text-title;
            .leader{
                display: none;
            }
            .name.link:hover{
                color: $text-title;
                text-decoration: none;
            }
        }
        .name{
            flex: 0 1 auto;
            min-width: 0;
            overflow: hidden;
            text-overflow: ellipsis;
            white-space: nowrap;
            &.link{
                cursor: pointer;
                &:hover{
                    color: $color-main;
                    text-decoration: underline;
                }
            }
        }
        // 只占名称和金额之间的空隙
        .leader{
            flex: 1 1 auto;
            min-width: 12px;
            height: 0;
            margin: 0 8px;
            border-bottom: 1px dashed $color-border;
        }
        .price{
            flex-shrink: 0;
            font-family: "JetBrainsMonoDiary";
        }
    }
}

@media (prefers-color-scheme: dark) {
    .summary{
        color: $dark-text;
    }
    .title{
        color: $dark-text;
    }
    .bill-list{
        .bill-list-item{
            .leader{
                border-bottom-color: $dark-border;
            }
            &.selected{
                background: $yellow;
                color: $text-title;
            }
        }
    }
}

</style>
