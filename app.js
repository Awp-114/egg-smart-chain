const orders = [
  {id:'OD-261126-018', channel:'线上小程序', customer:'李女士 · 孕产康复', products:'孕哺臻养蛋 × 60', quantity:'60 枚', status:'待分配', statusClass:'pending', eta:'11 月 27 日', icon:'⌁'},
  {id:'OD-261126-017', channel:'听风者跑团', customer:'周教练 · 线下场景', products:'体能补给蛋 × 120', quantity:'120 枚', status:'待分配', statusClass:'pending', eta:'11 月 27 日', icon:'⌂', offline:true},
  {id:'OD-261126-016', channel:'线上小程序', customer:'赵阿姨 · 银发养护', products:'银发养护蛋 × 30', quantity:'30 枚', status:'履约中', statusClass:'processing', eta:'今天 16:00', icon:'⌁'},
  {id:'OD-261126-015', channel:'康悦产后中心', customer:'王老师 · 线下场景', products:'孕哺臻养蛋 × 80', quantity:'80 枚', status:'履约中', statusClass:'processing', eta:'今天 14:30', icon:'⌂', offline:true},
  {id:'OD-261126-014', channel:'青松老年社区', customer:'社区团购 · 线下场景', products:'银发养护蛋 × 90', quantity:'90 枚', status:'已完成', statusClass:'done', eta:'11 月 26 日', icon:'⌂', offline:true},
  {id:'OD-261126-013', channel:'线上小程序', customer:'陈先生 · 体能训练', products:'体能补给蛋 × 48', quantity:'48 枚', status:'已完成', statusClass:'done', eta:'11 月 26 日', icon:'⌁'},
];

const viewNames = {overview:'总览', decision:'智能决策', orders:'订单与渠道', trust:'信任与溯源'};
const defaultCosts = {feed:0.42, quality:0.08, packaging:0.12, online:0.16, offline:0.14, waste:0.11};
const modelStorageKey = 'egg-smart-chain-model-v1';
const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];

function showToast(message) {
  $('#toast-message').textContent = message;
  $('#toast').classList.add('show');
  window.clearTimeout(showToast.timer);
  showToast.timer = window.setTimeout(() => $('#toast').classList.remove('show'), 2300);
}

function renderOverviewOrders() {
  $('#overview-orders').innerHTML = orders.slice(0, 3).map((order) => `
    <div class="order-item">
      <span class="order-type ${order.offline ? 'offline' : ''}">${order.icon}</span>
      <div class="order-info"><strong>${order.channel}</strong><span>${order.products}</span></div>
      <span class="order-amount">${order.quantity}</span>
      <span class="order-status">${order.status}</span>
    </div>
  `).join('');
}

function renderOrdersTable() {
  $('#orders-table-body').innerHTML = orders.map((order) => `
    <div class="table-row">
      <div class="order-cell"><span class="order-type ${order.offline ? 'offline' : ''}">${order.icon}</span><div class="cell-main"><strong>${order.channel}</strong><span>${order.id} · ${order.customer}</span></div></div>
      <span class="product-cell">${order.products}</span><span>${order.quantity}</span><span><i class="status-chip ${order.statusClass}">${order.status}</i></span><span>${order.eta}</span><span class="table-arrow">›</span>
    </div>
  `).join('');
}

function switchView(view) {
  $$('.nav-item[data-view]').forEach((button) => button.classList.toggle('active', button.dataset.view === view));
  $$('.view').forEach((section) => section.classList.toggle('active-view', section.id === `${view}-view`));
  $('#page-title').textContent = viewNames[view];
}

function updateSliderLabels() {
  const demand = Number($('#demand-range').value);
  const loss = Number($('#loss-range').value);
  $('#demand-value').textContent = `${demand > 0 ? '+' : ''}${demand}%`;
  $('#loss-value').textContent = `${loss.toFixed(1)}%`;
}

function readCostInputs() {
  const values = {};
  $$('.cost-input').forEach((input) => { values[input.dataset.cost] = Math.max(0, Number(input.value) || 0); });
  return values;
}

function readCosts() {
  const values = readCostInputs();
  const loss = Number($('#loss-range').value) || 2.8;
  values.waste = Math.max(values.waste, 0.11 * (loss / 2.8));
  return values;
}

function saveModelState() {
  try {
    const state = {
      demand: Number($('#demand-range').value),
      loss: Number($('#loss-range').value),
      capacity: Number($('#capacity-input').value),
      price: Number($('#price-input').value),
      costs: readCostInputs(),
    };
    window.localStorage.setItem(modelStorageKey, JSON.stringify(state));
  } catch (error) {
    // 隐私模式或禁用存储时仍允许继续使用页面。
  }
}

function loadModelState() {
  try {
    const saved = JSON.parse(window.localStorage.getItem(modelStorageKey) || 'null');
    if (!saved || typeof saved !== 'object') return;
    if (Number.isFinite(saved.demand)) $('#demand-range').value = saved.demand;
    if (Number.isFinite(saved.loss)) $('#loss-range').value = saved.loss;
    if (Number.isFinite(saved.capacity) && saved.capacity > 0) $('#capacity-input').value = saved.capacity;
    if (Number.isFinite(saved.price) && saved.price > 0) $('#price-input').value = saved.price;
    if (saved.costs && typeof saved.costs === 'object') {
      $$('.cost-input').forEach((input) => {
        const value = Number(saved.costs[input.dataset.cost]);
        if (Number.isFinite(value) && value >= 0) input.value = value;
      });
    }
  } catch (error) {
    // 忽略损坏的本地状态，继续使用页面默认参数。
  }
}

function renderCostAnalysis(total, costs) {
  const baseUnitCost = Object.values(defaultCosts).reduce((sum, value) => sum + value, 0);
  const unitCost = Object.values(costs).reduce((sum, value) => sum + value, 0);
  const weeklyCost = Math.round(total * unitCost);
  const baseWeekly = Math.round(total * baseUnitCost);
  const labels = ['feed', 'quality', 'packaging', 'online', 'offline', 'waste'];
  $('#unit-cost-preview').textContent = `¥ ${unitCost.toFixed(2)} / 枚`;
  const variance = ((unitCost / baseUnitCost - 1) * 100);
  const isFlat = Math.abs(variance) < 0.05;
  $('#cost-change-preview').textContent = isFlat ? '与基准持平' : `${variance < 0 ? '低于' : '高于'}基准 ${Math.abs(variance).toFixed(1)}%`;
  $('#weekly-cost-label').textContent = `¥ ${weeklyCost.toLocaleString()} / 周`;
  $('#result-cost').textContent = `¥ ${weeklyCost.toLocaleString()}`;
  $('#result-cost-change').textContent = isFlat ? '基准持平' : `${variance < 0 ? '降本' : '增本'} ${Math.abs(variance).toFixed(1)}%`;
  labels.forEach((key) => {
    const amount = Math.round(total * costs[key]);
    const share = unitCost ? costs[key] / unitCost * 100 : 0;
    $(`#value-${key}`).textContent = `¥ ${amount.toLocaleString()}`;
    $(`#bar-${key}`).style.width = `${Math.max(3, share)}%`;
  });
  $('#feed-share').textContent = `${(unitCost ? costs.feed / unitCost * 100 : 0).toFixed(1)}%`;
  $('#cost-variance').textContent = isFlat ? '与基准持平' : `较基准 ${variance < 0 ? '↓' : '↑'} ${Math.abs(variance).toFixed(1)}%`;
  return {unitCost, weeklyCost, baseWeekly};
}

function runModel() {
  const demand = Number($('#demand-range').value);
  const loss = Number($('#loss-range').value);
  const capacity = Number($('#capacity-input').value) || 3200;
  const baseTotal = Math.round(Math.min(capacity * .93, 2980 + demand * 9 - (loss - 2.8) * 38));
  const total = Math.max(1500, baseTotal);
  const mix = [Math.round(total * (.34 + demand * .002)), Math.round(total * (.4 + demand * .001)), 0];
  mix[2] = total - mix[0] - mix[1];
  const costs = readCosts();
  const costResult = renderCostAnalysis(total, costs);
  const income = Math.round(86420 + demand * 560 - (loss - 2.8) * 830 - (costResult.unitCost - 1.03) * total * 0.32);
  const cost = costResult.weeklyCost;
  const fill = Math.max(85, Math.min(99.9, 96.8 + demand * .08 - (loss - 2.8) * 1.2));
  $('#result-income').textContent = `¥ ${income.toLocaleString()}`;
  $('#result-income-change').textContent = `${income >= 86420 ? '+' : ''}${((income / 86420 - 1) * 100).toFixed(1)}% 较基准`;
  $('#result-cost').textContent = `¥ ${cost.toLocaleString()}`;
  $('#result-fill').textContent = `${fill.toFixed(1)}%`;
  $('#result-total').textContent = `${total.toLocaleString()} 枚 / 周`;
  $('#result-a').textContent = mix[0].toLocaleString();
  $('#result-b').textContent = mix[1].toLocaleString();
  $('#result-c').textContent = mix[2].toLocaleString();
  $('#stack-a').style.width = `${(mix[0] / total) * 100}%`;
  $('#stack-b').style.width = `${(mix[1] / total) * 100}%`;
  $('#stack-c').style.width = `${(mix[2] / total) * 100}%`;
  $('#scenario-time').textContent = '刚刚运行';
  saveModelState();
  showToast('模型已完成重算，推荐方案已更新');
}

function resetModel() {
  $('#demand-range').value = 8;
  $('#loss-range').value = 2.8;
  $('#capacity-input').value = 3200;
  $('#price-input').value = 1.38;
  $$('.cost-input').forEach((input) => { input.value = defaultCosts[input.dataset.cost]; });
  updateSliderLabels();
  runModel();
}

function appendChat(text, role) {
  const bubble = document.createElement('div');
  bubble.className = `chat-bubble ${role}`;
  bubble.textContent = text;
  $('#ai-thread').appendChild(bubble);
  $('#ai-thread').scrollTop = $('#ai-thread').scrollHeight;
}

function aiReply(question) {
  const q = question.toLowerCase();
  if (q.includes('成本') || q.includes('饲料') || q.includes('物流') || q.includes('包装') || q.includes('品控')) {
    const costs = readCosts();
    const total = Number($('#result-total').textContent.replace(/[^0-9]/g, '')) || 2980;
    const unitCost = Object.values(costs).reduce((sum, value) => sum + value, 0);
    const feedShare = unitCost ? (costs.feed / unitCost * 100).toFixed(1) : '0.0';
    return `当前方案单位成本为 ¥${unitCost.toFixed(2)}，周成本约 ¥${Math.round(total * unitCost).toLocaleString()}。饲料占比 ${feedShare}%，建议先从饲料采购批量和线上物流合单入手，每枚各压降 ¥0.02，预计每周可释放约 ¥${Math.round(total * 0.04).toLocaleString()}。`;
  }
  if (q.includes('损耗') || q.includes('5%')) return '如果损耗率升到 5%，模型会优先压缩银发养护蛋的排产，并把线上订单的分配权重提高到 58%。预计农户收益下降约 2.1%，建议先把周五配送改为冷链早班。';
  if (q.includes('补') || q.includes('哪一款') || q.includes('优先')) return '建议优先补充体能补给蛋。过去 7 天跑团渠道需求增长 14%，当前库存周转仅 1.6 天。按保护价优先原则，建议本周排产比例上调 6%。';
  if (q.includes('收益') || q.includes('农户')) return '当前推荐方案下，农户预期收益为 ¥86,420，保护收购价 ¥1.38/枚。需求波动在 ±10% 内时，收益仍保持在基准线以上。';
  return '我已结合当前 12 笔待分配订单、3.2k 枚周产能和 2.8% 损耗率进行判断。你可以继续问我排产、保护价、损耗或渠道分配。';
}

function openAi() { $('#ai-drawer').classList.add('open'); }
function closeAi() { $('#ai-drawer').classList.remove('open'); }

$$('.nav-item[data-view]').forEach((button) => button.addEventListener('click', () => switchView(button.dataset.view)));
$$('[data-go]').forEach((button) => button.addEventListener('click', () => switchView(button.dataset.go)));
$('#demand-range').addEventListener('input', () => {
  updateSliderLabels();
  saveModelState();
});
$('#loss-range').addEventListener('input', () => {
  updateSliderLabels();
  renderCostAnalysis(Number($('#result-total').textContent.replace(/[^0-9]/g, '')) || 2980, readCosts());
  saveModelState();
});
$$('.cost-input').forEach((input) => input.addEventListener('input', () => {
  renderCostAnalysis(Number($('#result-total').textContent.replace(/[^0-9]/g, '')) || 2980, readCosts());
  saveModelState();
}));
$('#capacity-input').addEventListener('change', saveModelState);
$('#price-input').addEventListener('change', saveModelState);
$('#run-model').addEventListener('click', runModel);
$('#reset-model').addEventListener('click', resetModel);
$('#run-overview').addEventListener('click', () => showToast('实时数据已同步，分析建议已刷新'));
$('#export-orders').addEventListener('click', () => showToast('订单数据已导出为 CSV'));
$('#scan-batch').addEventListener('click', () => showToast('扫描器已就绪，请对准批次二维码'));
$('#trace-more').addEventListener('click', () => showToast('已加载全部 18 个合作农户批次'));
$('#notification-btn').addEventListener('click', () => showToast('暂无新的待处理通知'));
$('#open-ai').addEventListener('click', openAi);
$('#open-ai-decision').addEventListener('click', openAi);
$('#close-ai').addEventListener('click', closeAi);
$('#drawer-backdrop').addEventListener('click', closeAi);
$$('.chat-suggestion button').forEach((button) => button.addEventListener('click', () => { $('#ai-input').value = button.textContent; $('#ai-form').requestSubmit(); }));
$('#ai-form').addEventListener('submit', (event) => {
  event.preventDefault();
  const input = $('#ai-input');
  const question = input.value.trim();
  if (!question) return;
  appendChat(question, 'user');
  input.value = '';
  window.setTimeout(() => appendChat(aiReply(question), 'assistant'), 430);
});

renderOverviewOrders();
renderOrdersTable();
loadModelState();
updateSliderLabels();
renderCostAnalysis(2980, readCosts());

if ('serviceWorker' in navigator && window.location.protocol !== 'file:') {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
}

window.setInterval(() => {
  const seconds = Math.floor(Math.random() * 9) + 1;
  $('#sync-time').textContent = `${seconds} 秒前`;
}, 9000);
