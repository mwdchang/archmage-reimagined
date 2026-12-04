<template>
  <main>
    <div class="row w-[38rem] max-w-full mb-2">
      <ImageProxy src="/images/ui/market.png" />
      <div>
        <div class="section-header">Market</div>
        <div>
          Bid on rare, often illicit exotic goods in shadowed alleyways. These shops deal in everything from monsters
          and cursed relics to legendary heroes, far from the scrutiny of the law.
        </div>
      </div>
    </div>

    <div class="mb-2">
      Bidding status for
      <router-link :to="{ name: 'viewItem', params: { id: priceId } }">
        {{ readableStr(priceId) }}
      </router-link>
    </div>

    <market-table v-if="bidItems.length > 0" v-model="bidItems" item-type="item" :show-name="false"
      @confirm="makeBid" />

    <section class="form">
      <ActionButton :proxy-fn="makeBid" :label="'Bid'" />

    </section>
    <div v-if="errorStr" class="error">{{ errorStr }}</div>
  </main>
</template>

<script lang="ts" setup>
import { onMounted, ref } from 'vue';
import { API } from '@/api/api';
import MarketTable from '@/components/market-table.vue';
import ActionButton from '@/components/action-button.vue';
import { useMageStore } from '@/stores/mage';
import { readableStr } from '@/util/util';
import { MarketItem, Bid, BidContainer } from 'shared/src/market';
import { Mage } from 'shared/src/mage';
import ImageProxy from '@/components/ImageProxy.vue';

const props = defineProps<{
  priceId: string;
}>();

const mageStore = useMageStore();
const bidItems = ref<BidContainer[]>([]);
const errorStr = ref('');

const refresh = async () => {
  const itemList = (await API.get<MarketItem[]>(`/market-items`)).data.filter(d => {
    return d.priceId === props.priceId;
  });

  bidItems.value = [];
  for (const item of itemList) {
    bidItems.value.push({
      marketItem: item,
      bid: 0
    })
  }
};

const makeBid = async () => {
  const gameTable = mageStore.gameTable!;

  const badBids = bidItems.value.filter(item => {
    return item.bid > 0 && item.bid <= item.marketItem.basePrice * (1 + gameTable.blackmarket.minimum);
  });
  if (badBids.length > 0) {
    errorStr.value = `Bids must be ${gameTable.blackmarket.minimum * 100} % higher than base prices`;
    return;
  }

  const payload: Bid[] = bidItems.value
    .filter(d => d.bid >= 0)
    .map(d => {
      return { marketId: d.marketItem.id, bid: d.bid }
    });

  errorStr.value = '';
  const result = (await API.post<{ mage: Mage }>('/market-bids', payload)).data;
  mageStore.setMage(result.mage);
  await refresh();
}

onMounted(async () => {
  await refresh();
});
</script>
