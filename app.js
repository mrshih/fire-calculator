// 財富自由投資計劃 - 應用邏輯

// 初始資料結構
let data = {
    entities: [],
    fireSettings: {
        returnRate: 0.05,           // 退休後年化報酬率（預設 5%）
        withdrawalType: "fixed",    // "fixed" 或 "percentage"
        withdrawalAmount: 40000,    // 固定金額（USD/年）
        withdrawalPercentage: 4,    // 固定比例（%）
        simulationYears: 50,        // 模擬年數
        exchangeRate: 32,           // 美金兌台幣匯率
        inflationRate: 0.03         // 年通膨率（預設 3%）
    }
};

// localStorage 鍵名
const LOCAL_STORAGE_KEY = 'fireCalculatorData';

// 是否已初始化
let isInitialized = false;

// 當前選中的實體 ID
let selectedEntityId = null;

// 顏色陣列
const colors = ['#4a7c6f', '#8b7355', '#7ecec0', '#e67e22', '#9b59b6', '#3498db'];

// ========== 工具函數 ==========

// 生成唯一 ID
function generateId() {
    return Date.now().toString(36) + Math.random().toString(36).substr(2);
}

// 格式化數字（取到個位數）
function formatNumber(value) {
    return Math.round(value).toLocaleString('en-US');
}

// 格式化百分比
function formatPercent(value) {
    return (value * 100).toFixed(2) + '%';
}

// 格式化美金（取到個位數，帶千分位）
function formatUSD(value) {
    return Math.round(value).toLocaleString('en-US');
}

// 儲存到 localStorage
function saveToLocalStorage() {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(data));
}

// 從 localStorage 載入
function loadFromLocalStorage() {
    const saved = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (saved) {
        try {
            const parsed = JSON.parse(saved);
            if (parsed.entities && Array.isArray(parsed.entities)) {
                data = parsed;
                return true;
            }
        } catch (e) {
            console.error('載入資料失敗:', e);
        }
    }
    return false;
}

// 備份資料（下載 JSON）
function exportData() {
    const now = new Date();
    const timestamp = now.getFullYear() + '-' +
        String(now.getMonth() + 1).padStart(2, '0') + '-' +
        String(now.getDate()).padStart(2, '0') + '_' +
        String(now.getHours()).padStart(2, '0') + '-' +
        String(now.getMinutes()).padStart(2, '0') + '-' +
        String(now.getSeconds()).padStart(2, '0');

    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `財富自由投資計劃_${timestamp}.json`;
    a.click();
    URL.revokeObjectURL(url);
}

// 清除所有資料
function clearAllData() {
    if (!confirm('確定要清除所有資料嗎？此操作無法復原。')) return;
    if (!confirm('再次確認：所有投資實體與設定都將被刪除。是否繼續？')) return;

    data = {
        entities: [],
        fireSettings: {
            returnRate: 0.05,
            withdrawalType: "fixed",
            withdrawalAmount: 40000,
            withdrawalPercentage: 4,
            simulationYears: 50,
            exchangeRate: 32,
            inflationRate: 0.03
        }
    };
    selectedEntityId = null;
    document.getElementById('entitySelect').value = '';
    saveToLocalStorage();
    renderAll();
    alert('所有資料已清除。');
}

// 匯入資料
function importData(file) {
    const reader = new FileReader();
    reader.onload = (e) => {
        try {
            const imported = JSON.parse(e.target.result);
            if (imported.entities && Array.isArray(imported.entities)) {
                data = imported;
                saveToLocalStorage();
                renderAll();
                alert('匯入成功！');
            } else {
                alert('無效的資料格式');
            }
        } catch (err) {
            alert('檔案格式錯誤');
        }
    };
    reader.readAsText(file);
}

// 解析年月字串為日期物件
function parseYearMonth(str) {
    const [year, month] = str.split('-').map(Number);
    return { year, month };
}

// 計算兩個年月之間的月數差
function monthsBetween(start, end) {
    const startParsed = parseYearMonth(start);
    const endParsed = parseYearMonth(end);
    return (endParsed.year - startParsed.year) * 12 + (endParsed.month - startParsed.month);
}

// 生成時間序列（年度節點）
function generateTimeSeries(startDate, endDate) {
    const series = [];
    const start = parseYearMonth(startDate);
    const end = parseYearMonth(endDate);

    // 第一筆是起始日期
    series.push({
        date: startDate,
        completed: false,
        amount: 0
    });

    // 從下一年開始，每年同月份新增一筆
    let currentYear = start.year + 1;
    while (currentYear < end.year || (currentYear === end.year && start.month <= end.month)) {
        const dateStr = `${currentYear}-${String(start.month).padStart(2, '0')}`;
        if (dateStr <= endDate) {
            series.push({
                date: dateStr,
                completed: false,
                amount: 0
            });
        }
        currentYear++;
    }

    // 如果結束日期不在序列中，加入結束日期
    if (series[series.length - 1].date !== endDate) {
        series.push({
            date: endDate,
            completed: false,
            amount: 0
        });
    }

    return series;
}

// ========== 計算函數 ==========

// 計算單一實體的投資數據
function calculateEntityData(entity) {
    const { returnRate, investments } = entity;
    let cumulativeInvestment = 0;
    let futureValue = 0;

    const calculatedInvestments = investments.map((inv, index) => {
        cumulativeInvestment += inv.amount;

        // 計算預期資產
        if (index === 0) {
            futureValue = inv.amount;
        } else {
            // 計算與上一筆投入的月數差
            const prevDate = investments[index - 1].date;
            const currDate = inv.date;
            const months = monthsBetween(prevDate, currDate);

            // 複利成長
            futureValue = futureValue * Math.pow(1 + returnRate, months / 12) + inv.amount;
        }

        return {
            ...inv,
            cumulativeInvestment,
            futureValue
        };
    });

    const totalInvestment = cumulativeInvestment;
    const finalAsset = futureValue;
    const profit = finalAsset - totalInvestment;
    const profitRate = totalInvestment > 0 ? profit / totalInvestment : 0;

    return {
        calculatedInvestments,
        totalInvestment,
        finalAsset,
        profit,
        profitRate
    };
}

// 計算所有實體的總計
function calculateTotals() {
    let totalInvestment = 0;
    let totalFinalAsset = 0;

    const entityResults = data.entities.map(entity => {
        const result = calculateEntityData(entity);
        totalInvestment += result.totalInvestment;
        totalFinalAsset += result.finalAsset;
        return {
            entity,
            ...result
        };
    });

    const totalProfit = totalFinalAsset - totalInvestment;
    const totalProfitRate = totalInvestment > 0 ? totalProfit / totalInvestment : 0;

    return {
        entityResults,
        totalInvestment,
        totalFinalAsset,
        totalProfit,
        totalProfitRate
    };
}

// FIRE 模擬計算
function simulateFIRE(initialAsset, returnRate, withdrawalType, withdrawalValue, years, inflationRate) {
    const results = [];
    let currentAsset = initialAsset;

    for (let year = 1; year <= years; year++) {
        const yearStart = currentAsset;

        // 計算投資收益
        const investmentGain = yearStart * returnRate;

        // 計算提領金額（考慮通膨調整）
        let withdrawal;
        if (withdrawalType === 'fixed') {
            // 固定金額隨通膨調整，維持購買力
            withdrawal = withdrawalValue * Math.pow(1 + inflationRate, year - 1);
        } else {
            withdrawal = yearStart * (withdrawalValue / 100);
        }

        // 計算年末資產（不能為負）
        const yearEnd = Math.max(0, yearStart + investmentGain - withdrawal);

        results.push({
            year,
            yearStart,
            investmentGain,
            withdrawal: Math.min(withdrawal, yearStart + investmentGain), // 實際提領不能超過可用資產
            yearEnd
        });

        currentAsset = yearEnd;

        // 如果資產歸零，停止模擬
        if (currentAsset <= 0) break;
    }

    return results;
}

// ========== 渲染函數 ==========

// 渲染總覽頁
function renderOverview() {
    const totals = calculateTotals();
    const tableBody = document.getElementById('overviewTableBody');

    // 渲染表格
    if (totals.entityResults.length === 0) {
        tableBody.innerHTML = `
            <tr>
                <td colspan="6" style="text-align: center; color: #888; padding: 30px;">
                    尚未新增任何投資實體
                </td>
            </tr>
        `;
    } else {
        tableBody.innerHTML = totals.entityResults.map(result => {
            const includeInFIRE = result.entity.includeInFIRE !== false;
            return `
                <tr>
                    <td>${result.entity.name}</td>
                    <td>${formatNumber(result.totalInvestment)}</td>
                    <td>${formatNumber(result.finalAsset)}</td>
                    <td>${formatNumber(result.profit)}</td>
                    <td>${formatPercent(result.profitRate)}</td>
                    <td style="text-align: center">
                        <input type="checkbox"
                            ${includeInFIRE ? 'checked' : ''}
                            data-entity-id="${result.entity.id}"
                            onchange="handleIncludeInFIREChange(this)">
                    </td>
                </tr>
            `;
        }).join('');
    }

    // 更新總計
    document.getElementById('totalInvestment').textContent = formatNumber(totals.totalInvestment);
    document.getElementById('totalFinalAsset').textContent = formatNumber(totals.totalFinalAsset);
    document.getElementById('totalProfit').textContent = formatNumber(totals.totalProfit);
    document.getElementById('totalProfitRate').textContent = formatPercent(totals.totalProfitRate);

    // 渲染長條圖
    renderOverviewChart(totals);
}

// 渲染總覽長條圖
function renderOverviewChart(totals) {
    const legendContainer = document.getElementById('overviewLegend');
    const chartContainer = document.getElementById('overviewBarChart');

    if (totals.entityResults.length === 0 || totals.totalFinalAsset === 0) {
        legendContainer.innerHTML = '';
        chartContainer.innerHTML = '<div style="width: 100%; text-align: center; color: #888; line-height: 40px;">無資料</div>';
        return;
    }

    // 圖例
    legendContainer.innerHTML = totals.entityResults.map((result, index) => `
        <div class="legend-item">
            <div class="legend-color" style="background: ${colors[index % colors.length]}"></div>
            <span>${result.entity.name}</span>
        </div>
    `).join('');

    // 長條圖
    chartContainer.innerHTML = totals.entityResults.map((result, index) => {
        const percent = (result.finalAsset / totals.totalFinalAsset * 100).toFixed(1);
        return `
            <div class="bar-segment" style="width: ${percent}%; background: ${colors[index % colors.length]}">
                ${percent > 10 ? percent + '%' : ''}
            </div>
        `;
    }).join('');
}

// 更新實體下拉選單
function updateEntitySelect() {
    const select = document.getElementById('entitySelect');
    const currentValue = select.value;

    select.innerHTML = '<option value="">-- 請選擇 --</option>' +
        data.entities.map(entity => `
            <option value="${entity.id}">${entity.name}</option>
        `).join('');

    // 嘗試恢復之前的選擇
    if (currentValue && data.entities.find(e => e.id === currentValue)) {
        select.value = currentValue;
    }
}

// 渲染實體詳情
function renderEntityDetail() {
    const entityDetail = document.getElementById('entityDetail');
    const noEntityMsg = document.getElementById('noEntitySelected');
    const editBtn = document.getElementById('editEntityBtn');
    const deleteBtn = document.getElementById('deleteEntityBtn');

    if (!selectedEntityId) {
        entityDetail.classList.add('hidden');
        noEntityMsg.style.display = 'block';
        editBtn.disabled = true;
        deleteBtn.disabled = true;
        return;
    }

    const entity = data.entities.find(e => e.id === selectedEntityId);
    if (!entity) {
        selectedEntityId = null;
        renderEntityDetail();
        return;
    }

    entityDetail.classList.remove('hidden');
    noEntityMsg.style.display = 'none';
    editBtn.disabled = false;
    deleteBtn.disabled = false;

    // 更新實體資訊
    document.getElementById('detailEntityName').textContent = entity.name;
    document.getElementById('detailReturnRate').textContent = (entity.returnRate * 100).toFixed(1) + '%';
    document.getElementById('detailPeriod').textContent = `${entity.startDate} ~ ${entity.endDate}`;

    // 計算數據
    const entityData = calculateEntityData(entity);

    // 渲染投入表格
    const tableBody = document.getElementById('investmentTableBody');
    tableBody.innerHTML = entityData.calculatedInvestments.map((inv, index) => `
        <tr>
            <td>${inv.date}</td>
            <td style="text-align: center">
                <input type="checkbox"
                    ${inv.completed ? 'checked' : ''}
                    data-index="${index}"
                    onchange="handleCompletedChange(this)">
            </td>
            <td>
                <input type="number"
                    value="${inv.amount}"
                    step="0.01"
                    min="0"
                    data-index="${index}"
                    onchange="handleAmountChange(this)">
            </td>
            <td>${formatNumber(inv.cumulativeInvestment)}</td>
            <td>${formatNumber(inv.futureValue)}</td>
        </tr>
    `).join('');

    // 更新摘要
    document.getElementById('entityTotalInvestment').textContent = formatNumber(entityData.totalInvestment);
    document.getElementById('entityFinalAsset').textContent = formatNumber(entityData.finalAsset);
    document.getElementById('entityProfit').textContent = formatNumber(entityData.profit);
    document.getElementById('entityProfitRate').textContent = formatPercent(entityData.profitRate);
}

// 渲染 FIRE 模擬
function renderFIRESimulation() {
    // 取得起始資產（只計算納入 FIRE 的實體）
    const fireEntities = data.entities.filter(e => e.includeInFIRE !== false);
    let initialAsset = 0;
    fireEntities.forEach(entity => {
        const result = calculateEntityData(entity);
        initialAsset += result.finalAsset;
    });

    // 更新起始資產顯示
    document.getElementById('fireInitialAsset').value = formatUSD(initialAsset);

    // 取得設定值
    const settings = data.fireSettings;
    const returnRate = settings.returnRate;
    const withdrawalType = settings.withdrawalType;
    const withdrawalValue = withdrawalType === 'fixed' ? settings.withdrawalAmount : settings.withdrawalPercentage;
    const years = settings.simulationYears;
    const inflationRate = settings.inflationRate || 0;

    // 執行模擬
    const results = simulateFIRE(initialAsset, returnRate, withdrawalType, withdrawalValue, years, inflationRate);

    // 計算摘要
    const totalWithdrawal = results.reduce((sum, r) => sum + r.withdrawal, 0);
    const finalAsset = results.length > 0 ? results[results.length - 1].yearEnd : initialAsset;
    const depleted = results.length > 0 && results[results.length - 1].yearEnd <= 0;
    const depletionYear = depleted ? results.length : null;

    // 更新摘要區

    const statusEl = document.getElementById('fireDepletionStatus');
    if (initialAsset <= 0) {
        statusEl.textContent = '無起始資產';
        statusEl.className = 'fire-summary-value warning';
    } else if (depleted) {
        statusEl.textContent = `第 ${depletionYear} 年耗盡`;
        statusEl.className = 'fire-summary-value warning';
    } else {
        statusEl.textContent = '資產充足';
        statusEl.className = 'fire-summary-value success';
    }

    // 渲染圖表
    renderFIREChart(results, initialAsset, years);

    // 渲染表格
    const exchangeRate = data.fireSettings.exchangeRate || 32;
    renderFIRETable(results, exchangeRate);
}

// 渲染 FIRE 圖表
function renderFIREChart(results, initialAsset, targetYears) {
    const chartContainer = document.getElementById('fireChart');

    if (initialAsset <= 0 || results.length === 0) {
        chartContainer.innerHTML = '<div style="width: 100%; text-align: center; color: #888; line-height: 200px;">無資料</div>';
        return;
    }

    // 找出最大值用於縮放
    const maxAsset = Math.max(initialAsset, ...results.map(r => r.yearStart));

    // 生成長條圖
    const bars = results.map(r => {
        const height = maxAsset > 0 ? (r.yearStart / maxAsset * 100) : 0;
        const isDepleted = r.yearEnd <= 0;
        return `
            <div class="fire-chart-bar ${isDepleted ? 'depleted' : ''}"
                 style="height: ${Math.max(height, 1)}%"
                 data-tooltip="第${r.year}年: $${formatUSD(r.yearStart)}">
            </div>
        `;
    }).join('');

    chartContainer.innerHTML = `
        <div class="fire-chart-labels">
            <span>$${formatUSD(maxAsset)}</span>
            <span>$${formatUSD(maxAsset / 2)}</span>
            <span>$0</span>
        </div>
        ${bars}
    `;
}

// 渲染 FIRE 表格
function renderFIRETable(results, exchangeRate) {
    const tableBody = document.getElementById('fireTableBody');

    if (results.length === 0) {
        tableBody.innerHTML = `
            <tr>
                <td colspan="6" style="text-align: center; color: #888; padding: 30px;">
                    請先在總覽頁新增投資實體
                </td>
            </tr>
        `;
        return;
    }

    tableBody.innerHTML = results.map(r => {
        const isDepleted = r.yearEnd <= 0;
        const withdrawalTWD = r.withdrawal * exchangeRate;
        return `
            <tr class="${isDepleted ? 'depleted' : ''}">
                <td>${r.year}</td>
                <td>${formatUSD(r.yearStart)}</td>
                <td>${formatUSD(r.investmentGain)}</td>
                <td>${formatUSD(r.withdrawal)}</td>
                <td>${formatNumber(withdrawalTWD)}</td>
                <td>${formatUSD(r.yearEnd)}</td>
            </tr>
        `;
    }).join('');
}

// 渲染全部
function renderAll() {
    renderOverview();
    updateEntitySelect();
    renderEntityDetail();
    renderFIRESimulation();
    autoSave();
}

// ========== 事件處理 ==========

// 處理投入金額變更
function handleAmountChange(input) {
    const index = parseInt(input.dataset.index);
    const value = parseFloat(input.value) || 0;

    const entity = data.entities.find(e => e.id === selectedEntityId);
    if (entity && entity.investments[index] !== undefined) {
        entity.investments[index].amount = value;
        renderAll();
    }
}

// 處理完成狀態變更
function handleCompletedChange(checkbox) {
    const index = parseInt(checkbox.dataset.index);

    const entity = data.entities.find(e => e.id === selectedEntityId);
    if (entity && entity.investments[index] !== undefined) {
        entity.investments[index].completed = checkbox.checked;
        autoSave();
    }
}

// 處理納入 FIRE 狀態變更
function handleIncludeInFIREChange(checkbox) {
    const entityId = checkbox.dataset.entityId;
    const entity = data.entities.find(e => e.id === entityId);
    if (entity) {
        entity.includeInFIRE = checkbox.checked;
        renderFIRESimulation();
        autoSave();
    }
}

// 設定頁籤切換
function setupTabs() {
    document.querySelectorAll('.tab').forEach(tab => {
        tab.addEventListener('click', () => {
            document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
            document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));

            tab.classList.add('active');
            document.getElementById(tab.dataset.tab).classList.add('active');
        });
    });
}

// 設定實體選擇器
function setupEntitySelector() {
    const select = document.getElementById('entitySelect');
    select.addEventListener('change', () => {
        selectedEntityId = select.value || null;
        renderEntityDetail();
    });
}

// 設定新增實體按鈕
function setupAddEntity() {
    const addBtn = document.getElementById('addEntityBtn');
    const modal = document.getElementById('addEntityModal');
    const cancelBtn = document.getElementById('cancelAddEntity');
    const confirmBtn = document.getElementById('confirmAddEntity');

    // 設定預設日期
    const today = new Date();
    const defaultStart = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;
    const defaultEnd = `${today.getFullYear() + 10}-${String(today.getMonth() + 1).padStart(2, '0')}`;

    addBtn.addEventListener('click', () => {
        document.getElementById('entityName').value = '';
        document.getElementById('entityReturnRate').value = '7';
        document.getElementById('entityStartDate').value = defaultStart;
        document.getElementById('entityEndDate').value = defaultEnd;
        modal.classList.remove('hidden');
    });

    cancelBtn.addEventListener('click', () => {
        modal.classList.add('hidden');
    });

    confirmBtn.addEventListener('click', () => {
        const name = document.getElementById('entityName').value.trim();
        const returnRate = parseFloat(document.getElementById('entityReturnRate').value) / 100;
        const startDate = document.getElementById('entityStartDate').value;
        const endDate = document.getElementById('entityEndDate').value;

        if (!name) {
            alert('請輸入實體名稱');
            return;
        }

        if (!startDate || !endDate) {
            alert('請選擇起始和結束年月');
            return;
        }

        if (startDate >= endDate) {
            alert('結束年月必須晚於起始年月');
            return;
        }

        const newEntity = {
            id: generateId(),
            name,
            returnRate,
            startDate,
            endDate,
            investments: generateTimeSeries(startDate, endDate),
            includeInFIRE: true
        };

        data.entities.push(newEntity);
        modal.classList.add('hidden');
        renderAll();
    });
}

// 設定編輯實體
function setupEditEntity() {
    const editBtn = document.getElementById('editEntityBtn');
    const modal = document.getElementById('editEntityModal');
    const cancelBtn = document.getElementById('cancelEditEntity');
    const confirmBtn = document.getElementById('confirmEditEntity');

    editBtn.addEventListener('click', () => {
        const entity = data.entities.find(e => e.id === selectedEntityId);
        if (!entity) return;

        document.getElementById('editEntityName').value = entity.name;
        document.getElementById('editEntityReturnRate').value = (entity.returnRate * 100).toFixed(1);
        document.getElementById('editEntityStartDate').value = entity.startDate;
        document.getElementById('editEntityEndDate').value = entity.endDate;
        modal.classList.remove('hidden');
    });

    cancelBtn.addEventListener('click', () => {
        modal.classList.add('hidden');
    });

    confirmBtn.addEventListener('click', () => {
        const entity = data.entities.find(e => e.id === selectedEntityId);
        if (!entity) return;

        const name = document.getElementById('editEntityName').value.trim();
        const returnRate = parseFloat(document.getElementById('editEntityReturnRate').value) / 100;
        const startDate = document.getElementById('editEntityStartDate').value;
        const endDate = document.getElementById('editEntityEndDate').value;

        if (!name) {
            alert('請輸入實體名稱');
            return;
        }

        if (!startDate || !endDate) {
            alert('請選擇起始和結束年月');
            return;
        }

        if (startDate >= endDate) {
            alert('結束年月必須晚於起始年月');
            return;
        }

        // 檢查日期是否有變更
        const datesChanged = entity.startDate !== startDate || entity.endDate !== endDate;

        entity.name = name;
        entity.returnRate = returnRate;

        if (datesChanged) {
            // 保存舊的投入記錄
            const oldInvestments = new Map(entity.investments.map(inv => [inv.date, inv]));

            // 生成新的時間序列
            entity.startDate = startDate;
            entity.endDate = endDate;
            entity.investments = generateTimeSeries(startDate, endDate);

            // 嘗試恢復舊的投入金額
            entity.investments.forEach(inv => {
                const oldInv = oldInvestments.get(inv.date);
                if (oldInv) {
                    inv.amount = oldInv.amount;
                    inv.completed = oldInv.completed;
                }
            });
        }

        modal.classList.add('hidden');
        renderAll();
    });
}

// 設定刪除實體
function setupDeleteEntity() {
    const deleteBtn = document.getElementById('deleteEntityBtn');

    deleteBtn.addEventListener('click', () => {
        const entity = data.entities.find(e => e.id === selectedEntityId);
        if (!entity) return;

        if (confirm(`確定要刪除「${entity.name}」嗎？此操作無法復原。`)) {
            data.entities = data.entities.filter(e => e.id !== selectedEntityId);
            selectedEntityId = null;
            document.getElementById('entitySelect').value = '';
            renderAll();
        }
    });
}

// 設定 FIRE 模擬參數事件
function setupFIRESettings() {
    // 確保 fireSettings 存在（相容舊檔案）
    if (!data.fireSettings) {
        data.fireSettings = {
            returnRate: 0.05,
            withdrawalType: "fixed",
            withdrawalAmount: 40000,
            withdrawalPercentage: 4,
            simulationYears: 50,
            exchangeRate: 32
        };
    }
    const returnRateInput = document.getElementById('fireReturnRate');
    const withdrawalAmountInput = document.getElementById('fireWithdrawalAmount');
    const withdrawalPercentageInput = document.getElementById('fireWithdrawalPercentage');
    const simulationYearsInput = document.getElementById('fireSimulationYears');
    const exchangeRateInput = document.getElementById('fireExchangeRate');
    const inflationRateInput = document.getElementById('fireInflationRate');
    const withdrawalTypeRadios = document.querySelectorAll('input[name="withdrawalType"]');
    const fixedAmountSetting = document.getElementById('fixedAmountSetting');
    const percentageSetting = document.getElementById('percentageSetting');

    // 初始化顯示值
    returnRateInput.value = (data.fireSettings.returnRate * 100).toFixed(1);
    withdrawalAmountInput.value = data.fireSettings.withdrawalAmount;
    withdrawalPercentageInput.value = data.fireSettings.withdrawalPercentage;
    simulationYearsInput.value = data.fireSettings.simulationYears;
    exchangeRateInput.value = data.fireSettings.exchangeRate;
    inflationRateInput.value = (data.fireSettings.inflationRate * 100).toFixed(1);

    // 設定提領方式初始狀態
    withdrawalTypeRadios.forEach(radio => {
        radio.checked = radio.value === data.fireSettings.withdrawalType;
    });
    updateWithdrawalTypeUI(data.fireSettings.withdrawalType);

    // 年化報酬率變更
    returnRateInput.addEventListener('change', () => {
        data.fireSettings.returnRate = parseFloat(returnRateInput.value) / 100 || 0;
        renderFIRESimulation();
        autoSave();
    });

    // 提領金額變更
    withdrawalAmountInput.addEventListener('change', () => {
        data.fireSettings.withdrawalAmount = parseFloat(withdrawalAmountInput.value) || 0;
        renderFIRESimulation();
        autoSave();
    });

    // 提領比例變更
    withdrawalPercentageInput.addEventListener('change', () => {
        data.fireSettings.withdrawalPercentage = parseFloat(withdrawalPercentageInput.value) || 0;
        renderFIRESimulation();
        autoSave();
    });

    // 模擬年數變更
    simulationYearsInput.addEventListener('change', () => {
        data.fireSettings.simulationYears = parseInt(simulationYearsInput.value) || 50;
        renderFIRESimulation();
        autoSave();
    });

    // 匯率變更
    exchangeRateInput.addEventListener('change', () => {
        data.fireSettings.exchangeRate = parseFloat(exchangeRateInput.value) || 32;
        renderFIRESimulation();
        autoSave();
    });

    // 通膨率變更
    inflationRateInput.addEventListener('change', () => {
        data.fireSettings.inflationRate = parseFloat(inflationRateInput.value) / 100 || 0;
        renderFIRESimulation();
        autoSave();
    });

    // 提領方式變更
    withdrawalTypeRadios.forEach(radio => {
        radio.addEventListener('change', () => {
            data.fireSettings.withdrawalType = radio.value;
            updateWithdrawalTypeUI(radio.value);
            renderFIRESimulation();
            autoSave();
        });
    });

    function updateWithdrawalTypeUI(type) {
        const inflationSetting = document.getElementById('inflationSetting');
        if (type === 'fixed') {
            fixedAmountSetting.classList.remove('hidden');
            percentageSetting.classList.add('hidden');
            inflationSetting.classList.remove('hidden');
        } else {
            fixedAmountSetting.classList.add('hidden');
            percentageSetting.classList.remove('hidden');
            inflationSetting.classList.add('hidden');
        }
    }
}

// ========== 檔案操作 ==========

// 顯示儲存狀態
function showSaveStatus(status) {
    const el = document.getElementById('saveStatus');
    if (!el) return;

    const messages = {
        saving: '儲存中...',
        saved: '已自動儲存',
        needSetup: '請先點擊「存檔」選擇位置',
        error: '儲存失敗'
    };

    el.textContent = messages[status] || '';
    el.className = 'save-status visible ' + status;

    if (status === 'saved') {
        setTimeout(() => el.classList.remove('visible'), 2000);
    }
}

// 自動儲存
function autoSave() {
    if (!isInitialized) return;
    showSaveStatus('saving');
    try {
        saveToLocalStorage();
        showSaveStatus('saved');
    } catch (err) {
        showSaveStatus('error');
    }
}


// 設定頁面
function setupSettings() {
    document.getElementById('exportBtn').addEventListener('click', exportData);
    document.getElementById('importBtn').addEventListener('click', () => {
        document.getElementById('importFileInput').click();
    });
    document.getElementById('importFileInput').addEventListener('change', (e) => {
        if (e.target.files[0]) {
            importData(e.target.files[0]);
        }
    });
    document.getElementById('clearAllBtn').addEventListener('click', clearAllData);
}

// 初始化
function init() {
    loadFromLocalStorage();
    setupTabs();
    setupEntitySelector();
    setupAddEntity();
    setupEditEntity();
    setupDeleteEntity();
    setupFIRESettings();
    setupSettings();
    renderAll();
    isInitialized = true;
}

// 啟動
document.addEventListener('DOMContentLoaded', init);

// 將函數暴露到全域（供 HTML 中的 inline event handler 使用）
window.handleAmountChange = handleAmountChange;
window.handleCompletedChange = handleCompletedChange;
window.handleIncludeInFIREChange = handleIncludeInFIREChange;
