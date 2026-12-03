<template>
    <div class="bill">
        <div class="bill-header">
            <div>
                <div class="title">{{ MonthNameMap.get(billMonthData.month) }}</div>
                <div class="subtitle">{{billMonthData.month_id.substring(0,4)}}</div>
            </div>
            <BillMonthSummary
                :bill-month="billMonthData"
                :exceptSum="exceptSum"
            />
        </div>

        <!--  TOP INCOME & OUTCOME   -->
        <BillTop5 v-model="outcomeTop5" title="单项支出 TOP 5" :month-data="billMonthData"/>

        <table>
            <thead>
                <tr>
                    <th class="center">日期</th>
                    <th>收入</th>
                    <th>支出</th>
                    <th class="label center">具体</th>
                </tr>
            </thead>
            <tbody>
                <tr
                    v-for="item in billMonthData.days"
                    :key="item.date"
                    :class="{selected: popupDay?.id === item.id}"
                >
                    <td
                        class="date center number link"
                        data-bill-day-trigger
                        @click="event => openDayPopup(item, event)"
                    >
                        {{ dateProcess(item.date).day }}
                        <span class="text-gray">{{ dateProcess(item.date).weekShort }}</span>
                    </td>
                    <td class="income amount number">
                        <span v-if="item.sumIncome === 0" class="text-invalid">~</span>
                        <span v-else-if="item.sumIncome > 0" class="text-income">
                            +{{ item.sumIncome.toFixed(projectStore.moneyAccuracy) || '-' }}
                        </span>
                        <span v-else>
                            {{ item.sumIncome.toFixed(projectStore.moneyAccuracy) || '-' }}
                        </span>
                    </td>
                    <td class="output amount number">
                        <span v-if="item.sumOutput === 0" class="text-invalid">~</span>
                        <span v-else-if="item.sumOutput > 0" class="text-income">+{{ item.sumOutput.toFixed(projectStore.moneyAccuracy) || '-' }}</span>
                        <span v-else>{{ item.sumOutput.toFixed(projectStore.moneyAccuracy) || '-' }}</span>
                    </td>
                    <td
                        class="label center"
                        v-tooltip="{
                            content: tooltipContent(item),
                            html: true,
                            theme: 'tooltip-bill'
                        }"
                    >
                        {{ tooltipContentWithoutReturn(item.items) }}
                    </td>
                </tr>
            </tbody>
        </table>

        <BillDayPopup
            v-if="popupDay"
            :day="popupDay"
            :edge="popupEdge"
            open-mode="edit"
            @close="closePopup"
        />
    </div>
</template>


<script setup lang="ts">
import {EntityBillDay, EntityBillItem, EntityBillMonth, EntityBillTop5Item, MonthNameMap} from "@/view/Bill/Bill.ts";
import {buildBillItemsTooltipHtml} from "@/view/Bill/billNavigation.ts";
import {useProjectStore} from "@/pinia/useProjectStore.ts";
import {dateProcess} from "@/utility.ts";
import BillMonthSummary from "@/view/Bill/BillMonthSummary.vue";
import BillTop5 from "@/view/Bill/BillTop5.vue";
import BillDayPopup from "@/view/Bill/BillDayPopup.vue";
import {onMounted, ref, watch} from "vue";

const projectStore = useProjectStore();

interface Props {
    billMonthData: EntityBillMonth,
}
const props = defineProps<Props>()

const popupDay = ref<EntityBillDay | null>(null)
const popupEdge = ref<'leading' | 'trailing'>('trailing')

function openDayPopup(day: EntityBillDay, event: MouseEvent) {
    popupEdge.value = event.clientX < window.innerWidth * 0.5 ? 'trailing' : 'leading'
    popupDay.value = day
}

function closePopup() {
    popupDay.value = null
}

// 过滤排除的消费项目
const outcomeTop5 = ref<Array<EntityBillTop5Item>>([])
const exceptSum = ref(0)

watch(outcomeTop5, newValue => {
    exceptSum.value = 0
    newValue.filter(item => item.isFiltered).forEach(item => {
        exceptSum.value = exceptSum.value + item.price
    })
    return exceptSum.value
}, {
    deep: true
})

onMounted(()=> {
    outcomeTop5.value = props.billMonthData.outcomeTop5.map(item => {
        item.isFiltered = false
        return item
    })
})

function tooltipContentWithoutReturn(billItemArray: Array<EntityBillItem>) {
    return billItemArray
        .map(item => {
            return `${item.item}`
        })
        .join('，')
}

function tooltipContent(day: EntityBillDay) {
    return buildBillItemsTooltipHtml(day.items, day.date, {
        sumIncome: day.sumIncome,
        sumOutput: day.sumOutput,
    })
}
</script>
