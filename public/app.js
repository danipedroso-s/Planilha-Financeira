const MONTHS=["Janeiro","Fevereiro","Março","Abril","Maio","Junho","Julho","Agosto","Setembro","Outubro","Novembro","Dezembro"];
const currency=new Intl.NumberFormat("pt-BR",{style:"currency",currency:"BRL"});
const integer=new Intl.NumberFormat("pt-BR",{maximumFractionDigits:0});
const byId=(id)=>document.getElementById(id);
let rows=[];
let selectedYear="";
let transactionSort={key:"dueDate",direction:"asc"};
let selectedStatuses=new Set();
function valueOf(value){return Number.isFinite(Number(value))?Number(value):0}
function income(row){return row.nature.toLocaleLowerCase("pt-BR")==="renda"}
function incomeGroup(row){
  if(!income(row))return"";
  const normalize=(value)=>String(value||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLocaleLowerCase("pt-BR").trim();
  const source=normalize(row.incomeSource);
  if(/\b(salario|ordenado|remuneracao)\b|\bpro[ -]?labore\b/.test(source))return"salary";
  if(/\b(aluguel|alugueis|locacao|locacoes)\b/.test(source))return"rent";
  if(/\b(outros?|outras?)\b/.test(source))return"other";
  const label=normalize(String(row.description||"")+" "+String(row.category||""));
  if(/\b(salario|ordenado|remuneracao)\b|\bpro[ -]?labore\b/.test(label))return"salary";
  if(/\b(aluguel|alugueis|locacao|locacoes)\b/.test(label))return"rent";
  return"other";
}
function signedValue(row){const amount=Math.abs(valueOf(row.plannedValue));return income(row)?amount:-amount}
function isSettled(row){return Boolean(row.paidDate)||/\b(paga|pago|recebida|recebido)\b/.test(String(row.status||"").toLocaleLowerCase("pt-BR"))}
function isOverdueExpense(row){
  if(income(row)||isSettled(row))return false;
  const dueDate=String(row.dueDate||""),validDue=/^\d{4}-\d{2}-\d{2}$/.test(dueDate),today=new Date(),todayLocal=[today.getFullYear(),String(today.getMonth()+1).padStart(2,"0"),String(today.getDate()).padStart(2,"0")].join("-"),status=String(row.status||"").toLocaleLowerCase("pt-BR");
  return(validDue&&dueDate<todayLocal)||status.includes("atras")||status.includes("vencid");
}
function totals(items){
  const result={income:0,expense:0};
  for(const row of items){if(income(row))result.income+=Math.abs(valueOf(row.plannedValue));else result.expense+=Math.abs(valueOf(row.plannedValue))}
  result.balance=items.reduce((sum,row)=>sum+signedValue(row),0);
  return result;
}
function dueDay(row){
  const match=String(row.dueDate||"").match(/^\d{4}-\d{2}-(\d{2})$/);
  return match?Number(match[1]):0;
}
function datePeriod(items){
  const first=[],second=[],missing=[];
  for(const row of items){const day=dueDay(row);if(day>=1&&day<=14)first.push(row);else if(day>=15&&day<=31)second.push(row);else missing.push(row)}
  return{first,second,missing};
}
function updateSplitNote(id,missing,amount){
  const note=byId(id);
  note.hidden=missing.length===0;
  note.textContent=missing.length?"Sem vencimento: "+currency.format(amount)+" em "+integer.format(missing.length)+(missing.length===1?" lançamento; incluído no total.":" lançamentos; incluídos no total."):"";
}
function updateIncomeSplitNote(missing){
  const note=byId("incomeSplitNote");
  note.hidden=missing.length===0;
  note.textContent=missing.length?"Sem vencimento: "+currency.format(sumPlanned(missing))+" em "+integer.format(missing.length)+(missing.length===1?" receita; incluída no total.":" receitas; incluídas no total."):"";
}
function selectedRows(){
  const month=byId("monthFilter").value;
  return rows.filter((row)=>row.year===Number(selectedYear)&&(month==="Todos"||row.month===month));
}
function setOptions(select,items,selected){
  select.replaceChildren(...items.map((value)=>{const option=document.createElement("option");option.value=value;option.textContent=value;option.selected=value===selected;return option}));
}
function preferredMonth(year){
  const available=new Set(rows.filter((row)=>row.year===Number(year)).map((row)=>row.month));
  const today=new Date(),current=MONTHS[today.getMonth()];
  if(Number(year)===today.getFullYear())return current;
  return available.has(current)?current:[...MONTHS].reverse().find((month)=>available.has(month))||"Todos";
}
function renderSummary(items){
  const incomes=items.filter(income),expenses=items.filter((row)=>!income(row)),result=totals(items);
  const incomeByGroup={salary:0,rent:0,other:0};
  for(const row of incomes){const group=incomeGroup(row);if(group)incomeByGroup[group]+=Math.abs(valueOf(row.plannedValue))}
  byId("salaryTotal").textContent=currency.format(incomeByGroup.salary);
  byId("rentTotal").textContent=currency.format(incomeByGroup.rent);
  byId("otherIncomeTotal").textContent=currency.format(incomeByGroup.other);
  byId("incomeTotal").textContent=currency.format(result.income);
  byId("expenseTotal").textContent=currency.format(result.expense);
  byId("expenseOverdueTotal").textContent=currency.format(sumPlanned(expenses.filter(isOverdueExpense)));
  const balanceTotal=byId("balanceTotal");
  balanceTotal.textContent=currency.format(result.balance);
  balanceTotal.classList.toggle("is-negative",result.balance<0);
  const periods=datePeriod(items),firstExpenses=periods.first.filter((row)=>!income(row)),secondExpenses=periods.second.filter((row)=>!income(row));
  const firstIncomes=periods.first.filter(income),secondIncomes=periods.second.filter(income),missingIncomes=periods.missing.filter(income);
  byId("incomeReceivedFirst").textContent=currency.format(sumPlanned(firstIncomes.filter(isSettled)));
  byId("incomeForecastFirst").textContent=currency.format(sumPlanned(firstIncomes.filter((row)=>!isSettled(row))));
  byId("incomeReceivedSecond").textContent=currency.format(sumPlanned(secondIncomes.filter(isSettled)));
  byId("incomeForecastSecond").textContent=currency.format(sumPlanned(secondIncomes.filter((row)=>!isSettled(row))));
  updateIncomeSplitNote(missingIncomes);
  byId("expenseFirstHalf").textContent=currency.format(sumPlanned(firstExpenses));
  byId("expenseSecondHalf").textContent=currency.format(sumPlanned(secondExpenses));
  const firstBalance=totals(periods.first).balance,secondBalance=totals(periods.second).balance;
  const firstBalanceValue=byId("balanceFirstHalf"),secondBalanceValue=byId("balanceSecondHalf");
  firstBalanceValue.textContent=currency.format(firstBalance);firstBalanceValue.classList.toggle("is-negative",firstBalance<0);
  secondBalanceValue.textContent=currency.format(secondBalance);secondBalanceValue.classList.toggle("is-negative",secondBalance<0);
  const missingExpenses=periods.missing.filter((row)=>!income(row));
  updateSplitNote("expenseSplitNote",missingExpenses,sumPlanned(missingExpenses));
  updateSplitNote("balanceSplitNote",periods.missing,totals(periods.missing).balance);
  const period=byId("monthFilter").value==="Todos"?"Ano de "+selectedYear:byId("monthFilter").value+" de "+selectedYear;
  byId("incomeHint").textContent=period;
  byId("expenseHint").textContent=period;
}
function svg(name,attrs){
  const element=document.createElementNS("http://www.w3.org/2000/svg",name);
  for(const key of Object.keys(attrs))element.setAttribute(key,String(attrs[key]));
  return element;
}
function renderMonthlyChart(){
  const chart=byId("monthlyChart");
  const width=Math.max(520,Math.round(chart.parentElement.clientWidth||720));
  const height=245,left=42,right=10,top=13,bottom=29,plotWidth=width-left-right,plotHeight=height-top-bottom;
  const data=MONTHS.map((month)=>{const result=totals(rows.filter((row)=>row.year===Number(selectedYear)&&row.month===month));return{month:month,income:result.income,expense:result.expense}});
  const max=Math.max(1,...data.map((item)=>Math.max(item.income,item.expense)));
  const groupWidth=plotWidth/12,barWidth=Math.min(15,groupWidth*.29);
  chart.setAttribute("viewBox","0 0 "+width+" "+height);
  chart.replaceChildren();
  const title=svg("title",{});title.textContent="Receitas e despesas em "+selectedYear;chart.append(title);
  for(let step=0;step<=3;step++){
    const y=top+plotHeight-plotHeight*step/3;
    chart.append(svg("line",{x1:left,y1:y,x2:width-right,y2:y,class:"grid-line"}));
    const label=svg("text",{x:left-8,y:y+3,"text-anchor":"end",class:"axis-label"});label.textContent=step===0?"0":integer.format(max*step/3);chart.append(label);
  }
  data.forEach((item,index)=>{
    const center=left+groupWidth*index+groupWidth/2;
    const hIncome=plotHeight*item.income/max,hExpense=plotHeight*item.expense/max;
    chart.append(svg("rect",{x:center-barWidth-1,y:top+plotHeight-hIncome,width:barWidth,height:item.income?Math.max(2,hIncome):0,rx:3,class:"bar-income"}));
    chart.append(svg("rect",{x:center+1,y:top+plotHeight-hExpense,width:barWidth,height:item.expense?Math.max(2,hExpense):0,rx:3,class:"bar-expense"}));
    const label=svg("text",{x:center,y:height-8,"text-anchor":"middle",class:"month-label"});label.textContent=item.month.slice(0,3).toLocaleLowerCase("pt-BR");chart.append(label);
  });
}
function renderCategories(items){
  const target=byId("categoryChart"),totalsByCategory=new Map();
  for(const row of items){if(income(row))continue;const category=row.category.trim()||"Sem categoria";totalsByCategory.set(category,(totalsByCategory.get(category)||0)+Math.abs(valueOf(row.plannedValue)))}
  const sorted=[...totalsByCategory.entries()].sort((a,b)=>b[1]-a[1]).slice(0,7);
  target.replaceChildren();
  if(!sorted.length){const empty=document.createElement("div");empty.className="category-empty";empty.textContent="Sem despesas neste período.";target.append(empty);return}
  const largest=Math.max(...sorted.map((item)=>item[1]),1);
  for(const item of sorted){
    const line=document.createElement("div");line.className="category-item";
    const meta=document.createElement("div");meta.className="category-meta";
    const name=document.createElement("span");name.className="category-name";name.textContent=item[0];
    const amount=document.createElement("span");amount.className="category-value";amount.textContent=currency.format(item[1]);
    const track=document.createElement("div");track.className="category-track";
    const fill=document.createElement("div");fill.className="category-fill";fill.style.width=Math.max(3,item[1]/largest*100)+"%";
    meta.append(name,amount);track.append(fill);line.append(meta,track);target.append(line);
  }
}
function annualState(row){
  const status=String(row.status||"").toLocaleLowerCase("pt-BR");
  if(/proje|previs|previst|estimad/.test(status)||row.projected===true)return"projected";
  const amount=valueOf(row.plannedValue),due=String(row.dueDate||"");
  const pastDue=/^\d{4}-\d{2}-\d{2}$/.test(due)&&due<new Date().toISOString().slice(0,10);
  if(isSettled(row)||/\b(zerado|zerada)\b/.test(status)||(pastDue&&amount===0))return"paid";
  if(status.includes("atras")||status.includes("vencid")||pastDue)return"overdue";
  return"open";
}
function combinedState(items){
  const states=items.map(annualState);
  if(states.includes("overdue"))return"overdue";
  if(states.includes("projected"))return"projected";
  if(states.length&&states.every((state)=>state==="paid"))return"paid";
  return"open";
}
function annualValueCell(items){
  const cell=document.createElement("td");cell.className="annual-value";
  const amount=items.reduce((sum,row)=>sum+valueOf(row.plannedValue),0);
  cell.textContent=currency.format(amount);
  if(items.length)cell.classList.add("annual-"+combinedState(items));
  return cell;
}
function renderAnnualCategories(){
  const body=byId("annualCategories"),empty=byId("annualEmpty"),year=Number(selectedYear);
  const expenses=rows.filter((row)=>row.year===year&&!income(row));
  const grouped=new Map();
  for(const row of expenses){
    const category=String(row.category||"").trim()||"Sem categoria";
    if(!grouped.has(category))grouped.set(category,[]);
    grouped.get(category).push(row);
  }
  const categories=[...grouped.entries()].sort((a,b)=>a[0].localeCompare(b[0],"pt-BR"));
  body.replaceChildren();
  byId("annualSubtitle").textContent="Detalhamento por categoria · "+selectedYear+" · ano completo";
  byId("annualCount").textContent=integer.format(expenses.length)+(expenses.length===1?" despesa":" despesas");
  empty.hidden=categories.length!==0;
  for(const [index,[category,categoryRows]] of categories.entries()){
    const groupId="annual-items-"+index;
    const categoryRow=document.createElement("tr");categoryRow.className="annual-category-row";
    const nameCell=document.createElement("th");nameCell.scope="row";
    const toggle=document.createElement("button");toggle.type="button";toggle.className="annual-toggle";toggle.setAttribute("aria-expanded","false");toggle.setAttribute("aria-controls",groupId);toggle.textContent=category;
    toggle.addEventListener("click",()=>{
      const expanded=toggle.getAttribute("aria-expanded")==="true";
      toggle.setAttribute("aria-expanded",String(!expanded));
      for(const detail of body.querySelectorAll('[data-parent="'+groupId+'"]'))detail.hidden=expanded;
    });
    nameCell.append(toggle);categoryRow.append(nameCell);
    for(const month of MONTHS)categoryRow.append(annualValueCell(categoryRows.filter((row)=>row.month===month)));
    categoryRow.append(annualValueCell(categoryRows));body.append(categoryRow);

    const detailGroups=new Map();
    for(const row of categoryRows){
      const description=String(row.description||"Sem descrição").trim()||"Sem descrição";
      const key=description.normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/\s+/g," ").toLocaleLowerCase("pt-BR");
      if(!detailGroups.has(key))detailGroups.set(key,{description:description,rows:[],firstDue:String(row.dueDate||"9999-99-99")});
      const detail=detailGroups.get(key);detail.rows.push(row);
      const due=String(row.dueDate||"9999-99-99");if(due<detail.firstDue)detail.firstDue=due;
    }
    const details=[...detailGroups.values()].sort((a,b)=>a.firstDue.localeCompare(b.firstDue)||a.description.localeCompare(b.description,"pt-BR"));
    for(const detail of details){
      const detailRow=document.createElement("tr");detailRow.className="annual-detail-row";detailRow.dataset.parent=groupId;detailRow.hidden=true;
      const description=document.createElement("th");description.scope="row";description.textContent=detail.description;detailRow.append(description);
      for(const month of MONTHS)detailRow.append(annualValueCell(detail.rows.filter((row)=>row.month===month)));
      detailRow.append(annualValueCell(detail.rows));body.append(detailRow);
    }
  }
}
function dateLabel(value){
  const match=String(value||"").match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return match?match[3]+"/"+match[2]+"/"+match[1]:(value||"—");
}
function statusClass(status){
  const text=status.toLocaleLowerCase("pt-BR");
  if(/\b(pago|paga|pagos|pagas|recebido|recebida|quitado|quitada)\b/.test(text))return"status-paid";
  if(text.includes("atras")||text.includes("vencid"))return"status-late";
  if(text.includes("a pagar")||text.includes("a receber"))return"status-pending";
  return"";
}
function shortMonthDate(value){
  const match=String(value||"").match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const abbreviations=["jan","fev","mar","abr","mai","jun","jul","ago","set","out","nov","dez"];
  return match?abbreviations[Number(match[2])-1]+"/"+match[1]:String(value||"");
}
function paydayItemState(row,incomeRow){
  const dueDate=String(row.dueDate||""),paidDate=String(row.paidDate||"");
  const validDue=/^\d{4}-\d{2}-\d{2}$/.test(dueDate),validPaid=/^\d{4}-\d{2}-\d{2}$/.test(paidDate);
  const settled=isSettled(row),rawStatus=String(row.status||"").toLocaleLowerCase("pt-BR");
  if(settled&&validDue&&validPaid&&paidDate>dueDate){
    const action=incomeRow?"recebida":"paga";
    return{className:"status-paid",note:(incomeRow?"Recebida":"Paga")+" com atraso · venceu em "+shortMonthDate(dueDate)+", "+action+" em "+shortMonthDate(paidDate)};
  }
  const today=new Date(),todayLocal=[today.getFullYear(),String(today.getMonth()+1).padStart(2,"0"),String(today.getDate()).padStart(2,"0")].join("-");
  const overdue=!settled&&((validDue&&dueDate<todayLocal)||rawStatus.includes("atras")||rawStatus.includes("vencid"));
  if(overdue)return{className:"status-late",note:validDue?(incomeRow?"A receber atrasada · prevista para ":"Vencida · venceu em ")+shortMonthDate(dueDate):(incomeRow?"A receber atrasada":"Vencida")};
  return{className:settled?"status-paid":(statusClass(String(row.status||""))||"status-pending"),note:""};
}
function sumPlanned(items){return items.reduce((sum,row)=>sum+Math.abs(valueOf(row.plannedValue)),0)}
function situationKey(row){return String(row.status||"").trim().toLocaleLowerCase("pt-BR")||"sem situação"}
function renderSituationFilters(items){
  const container=byId("situationFilterCards"),clear=byId("clearSituationFilters"),collator=new Intl.Collator("pt-BR",{sensitivity:"base"}),labels=new Map(),counts=new Map();
  for(const row of rows){const key=situationKey(row);if(!labels.has(key))labels.set(key,String(row.status||"").trim()||"Sem situação")}
  for(const row of items){const key=situationKey(row);counts.set(key,(counts.get(key)||0)+1)}
  container.replaceChildren();
  for(const [key,label] of [...labels.entries()].sort((a,b)=>collator.compare(a[1],b[1]))){
    const button=document.createElement("button");button.type="button";button.className="situation-filter-card";button.setAttribute("aria-pressed",String(selectedStatuses.has(key)));
    const name=document.createElement("span");name.textContent=label;
    const count=document.createElement("small"),total=counts.get(key)||0;count.textContent=integer.format(total)+(total===1?" lançamento":" lançamentos");
    button.append(name,count);button.addEventListener("click",()=>{if(selectedStatuses.has(key))selectedStatuses.delete(key);else selectedStatuses.add(key);renderTransactions(selectedRows())});container.append(button);
  }
  clear.hidden=selectedStatuses.size===0;
}
function progressText(done,total,incomeSide){
  const remaining=Math.max(0,total-done);
  if(incomeSide)return"Previsto: "+currency.format(total)+(remaining>0?" · Falta entrar: "+currency.format(remaining):" · Tudo recebido");
  const completedLabel="Já saiu: ";
  const remainingLabel="Falta pagar: ";
  return completedLabel+currency.format(done)+(remaining>0?" · "+remainingLabel+currency.format(remaining):"");
}
function appendPaydayItem(list,row,incomeRow){
  const state=paydayItemState(row,incomeRow);
  const item=document.createElement("li");item.className=("payday-item "+state.className).trim();
  const info=document.createElement("div");info.className="payday-item-info";
  const description=document.createElement("strong");description.textContent=String(row.description||"Sem descrição");
  if(state.note){const note=document.createElement("span");note.className="payday-item-note";note.textContent=state.note;info.append(description,note)}else info.append(description);
  const amount=document.createElement("strong");amount.className="payday-item-amount "+(incomeRow?"payday-amount-in":"payday-amount-out");amount.textContent=currency.format(Math.abs(valueOf(row.plannedValue)));
  item.append(info,amount);list.append(item);
}
function renderPaydaySummary(items){
  const month=byId("monthFilter").value;
  byId("paydayPeriod").textContent=month==="Todos"?"Ano completo · selecione um mês para ver cada quinzena":month+" de "+selectedYear;
  const validDays=new Set(["Dia 15","Dia 01"]);
  const budgetItems=items;
  const unassigned=budgetItems.filter((row)=>!validDays.has(String(row.paycheckDay||"").trim()));
  const warning=byId("paydayUnassigned");
  warning.hidden=unassigned.length===0;
  warning.textContent=unassigned.length?integer.format(unassigned.length)+(unassigned.length===1?" lançamento está":" lançamentos estão")+" sem dia do salário. Na planilha, escolha Dia 15 ou Dia 01 em “Pagar com salário”.":"";
  for(const card of document.querySelectorAll(".payday-card")){
    const day=card.dataset.payday;
    const assigned=budgetItems.filter((row)=>String(row.paycheckDay||"").trim()===day);
    const incomes=assigned.filter(income),expenses=assigned.filter((row)=>!income(row));
    const incomeTotal=sumPlanned(incomes),expenseTotal=sumPlanned(expenses);
    const received=sumPlanned(incomes.filter(isSettled)),paid=sumPlanned(expenses.filter(isSettled));
    card.querySelector(".payday-income-total").textContent=currency.format(received);
    card.querySelector(".payday-expense-total").textContent=currency.format(expenseTotal);
    card.querySelector(".payday-income-progress").textContent=progressText(received,incomeTotal,true);
    card.querySelector(".payday-expense-progress").textContent=progressText(paid,expenseTotal,false);
    const result=incomeTotal-expenseTotal,resultBox=card.querySelector(".payday-result");
    resultBox.classList.remove("is-short","is-covered","is-balanced");
    const resultLabel=card.querySelector(".payday-result-label"),resultValue=card.querySelector(".payday-result-value"),resultDetail=card.querySelector(".payday-result-detail");
    if(!assigned.length){
      resultBox.classList.add("is-balanced");resultLabel.textContent="Sem lançamentos neste salário";resultValue.textContent=currency.format(0);resultDetail.textContent="Marque Dia 15 ou Dia 01 na coluna “Pagar com salário”.";
    }else if(result<-.005){
      resultBox.classList.add("is-short");resultLabel.textContent="Falta prevista para pagar as contas";resultValue.textContent=currency.format(Math.abs(result));resultDetail.textContent="As entradas previstas não cobrem todas as contas.";
    }else if(result>.005){
      resultBox.classList.add("is-covered");resultLabel.textContent="Sobra prevista depois das contas";resultValue.textContent=currency.format(result);resultDetail.textContent="As entradas previstas cobrem as contas desta quinzena.";
    }else{
      resultBox.classList.add("is-balanced");resultLabel.textContent="O dinheiro fica certinho";resultValue.textContent=currency.format(0);resultDetail.textContent="O que entra cobre exatamente o total das contas.";
    }
    const incomeList=card.querySelector(".payday-income-list"),expenseList=card.querySelector(".payday-expense-list");
    incomeList.replaceChildren();expenseList.replaceChildren();
    [...incomes].sort((a,b)=>String(a.dueDate||"").localeCompare(String(b.dueDate||""))).forEach((row)=>appendPaydayItem(incomeList,row,true));
    [...expenses].sort((a,b)=>String(a.dueDate||"").localeCompare(String(b.dueDate||""))).forEach((row)=>appendPaydayItem(expenseList,row,false));
    card.querySelector(".payday-income-count").textContent=integer.format(incomes.length);
    card.querySelector(".payday-expense-count").textContent=integer.format(expenses.length);
    card.querySelector(".payday-empty-income").hidden=incomes.length!==0;
    card.querySelector(".payday-empty-expense").hidden=expenses.length!==0;
  }
}
function renderTransactions(items){
  const body=byId("transactions");
  renderSituationFilters(items);
  const visibleItems=selectedStatuses.size?items.filter((row)=>selectedStatuses.has(situationKey(row))):items;
  const collator=new Intl.Collator("pt-BR",{sensitivity:"base",numeric:true});
  const getSortValue=(row)=>{
    if(transactionSort.key==="plannedValue")return Math.abs(valueOf(row.plannedValue));
    return String(row[transactionSort.key]??"").trim();
  };
  const ordered=visibleItems.map((row,index)=>({row,index})).sort((a,b)=>{
    const left=getSortValue(a.row),right=getSortValue(b.row);
    const leftEmpty=left==="",rightEmpty=right==="";
    if(leftEmpty||rightEmpty)return leftEmpty===rightEmpty?a.index-b.index:(leftEmpty?1:-1);
    const comparison=transactionSort.key==="plannedValue"?left-right:collator.compare(left,right);
    return (transactionSort.direction==="asc"?comparison:-comparison)||a.index-b.index;
  }).map((item)=>item.row);
  for(const button of document.querySelectorAll(".table-sort")){
    const active=button.dataset.sortKey===transactionSort.key;
    const heading=button.closest("th");
    heading.setAttribute("aria-sort",active?(transactionSort.direction==="asc"?"ascending":"descending"):"none");
    button.querySelector("span").textContent=active?(transactionSort.direction==="asc"?"↑":"↓"):"↕";
  }
  body.replaceChildren();
  byId("rowCount").textContent=integer.format(ordered.length)+(ordered.length===1?" lançamento":" lançamentos");
  byId("emptyState").textContent=selectedStatuses.size?"Nenhum lançamento com essas situações neste período.":"Nenhum lançamento encontrado para este período.";
  byId("emptyState").hidden=ordered.length!==0;
  body.closest(".table-scroll").hidden=ordered.length===0;
  for(const row of ordered.slice(0,100)){
    const tr=document.createElement("tr");
    const description=document.createElement("td");description.className="description";description.textContent=row.description;
    const category=document.createElement("td");category.textContent=row.category||"—";
    const nature=document.createElement("td");const tag=document.createElement("span");tag.className="nature";tag.textContent=row.nature;nature.append(tag);
    const due=document.createElement("td");due.textContent=dateLabel(row.dueDate);
    const paid=document.createElement("td");paid.textContent=row.paidDate?dateLabel(row.paidDate):"—";
    const status=document.createElement("td");const statusTag=document.createElement("span");statusTag.className=("status "+statusClass(row.status)).trim();statusTag.textContent=row.status||"Sem situação";status.append(statusTag);
    const amount=document.createElement("td");amount.className="amount-cell "+(income(row)?"amount-income":"amount-expense");amount.textContent=currency.format(Math.abs(valueOf(row.plannedValue)));
    tr.append(description,category,nature,due,paid,status,amount);body.append(tr);
  }
}
function render(){
  const filtered=selectedRows();
  renderSummary(filtered);renderPaydaySummary(filtered);renderMonthlyChart();renderCategories(filtered);renderAnnualCategories();renderTransactions(filtered);
}
function sheetDate(value){
  if(value===""||value==null)return "";
  if(typeof value==="number")return new Date(Date.UTC(1899,11,30)+value*86400000).toISOString().slice(0,10);
  const match=String(value).trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  return match?match[3]+"-"+match[2].padStart(2,"0")+"-"+match[1].padStart(2,"0"):String(value);
}
function sheetNumber(value){
  if(typeof value==="number")return value;
  const text=String(value??"").replace(/[R$\s]/g,"");
  if(!text)return 0;
  const normalized=text.includes(",")?text.replace(/\./g,"").replace(",","."):text;
  const number=Number(normalized);
  return Number.isFinite(number)?number:0;
}
function parseSheetRows(values){
  const header=(values[0]||[]).map((value)=>String(value||"").trim().toLocaleLowerCase("pt-BR"));
  const fallback=["ano","mês","natureza","descrição","categoria","valor planejado","vencimento","pagar com salário","pago/recebido em","fonte de renda","situação"];
  const columns=header.length>=11?header:fallback;
  const at=(name)=>columns.indexOf(name);
  return values.slice(1).filter((row)=>row&&row.some((value)=>value!==""&&value!=null)).map((row)=>({
    year:Number(row[at("ano")]||0),
    month:String(row[at("mês")]||"").trim(),
    nature:String(row[at("natureza")]||"").trim(),
    description:String(row[at("descrição")]||"").trim(),
    category:String(row[at("categoria")]||"").trim(),
    plannedValue:sheetNumber(row[at("valor planejado")]),
    dueDate:sheetDate(row[at("vencimento")]),
    paycheckDay:String(row[at("pagar com salário")]||"").trim(),
    paidDate:sheetDate(row[at("pago/recebido em")]),
    incomeSource:String(row[at("fonte de renda")]||"").trim(),
    status:String(row[at("situação")]||"").trim(),
  })).filter((row)=>row.description&&row.year);
}
function showLogin(message=""){
  rows=[];
  byId("dashboard").hidden=true;byId("loading").hidden=true;byId("error").hidden=true;
  byId("refreshButton").disabled=true;byId("logoutButton").hidden=true;
  byId("login").hidden=false;
  const loginError=byId("loginError");loginError.textContent=message;loginError.hidden=!message;
}
async function loadFinance(forceRefresh=false){
  const button=byId("refreshButton"),status=byId("refreshStatus");
  button.disabled=true;
  if(forceRefresh)status.textContent="Atualizando…";
  try{
    const refreshedRows=parseSheetRows(await window.Sheets.load());
    if(!refreshedRows.length)throw new Error("A aba Base financeira não tem lançamentos preenchidos.");
    const previousYear=selectedYear,previousMonth=byId("monthFilter").value;
    rows=refreshedRows;
    const today=new Date(),currentYear=String(today.getFullYear());
    const years=[...new Set([...rows.map((row)=>row.year).filter(Boolean),today.getFullYear()])].sort((a,b)=>b-a).map(String);
    selectedYear=forceRefresh&&years.includes(previousYear)?previousYear:currentYear;
    setOptions(byId("yearFilter"),years,selectedYear);
    const months=["Todos",...MONTHS];
    const monthSelection=forceRefresh&&months.includes(previousMonth)?previousMonth:preferredMonth(selectedYear);
    setOptions(byId("monthFilter"),months,monthSelection);
    const updatedAt=new Date();
    byId("updatedAt").textContent=new Intl.DateTimeFormat("pt-BR",{dateStyle:"medium",timeStyle:"short"}).format(updatedAt);
    byId("login").hidden=true;byId("loading").hidden=true;byId("error").hidden=true;byId("dashboard").hidden=false;byId("logoutButton").hidden=false;render();
    if(forceRefresh)status.textContent="Planilha atualizada às "+new Intl.DateTimeFormat("pt-BR",{timeStyle:"short"}).format(updatedAt)+".";
  }catch(error){
    if(forceRefresh&&rows.length){status.textContent="Não foi possível atualizar: "+(error.message||"tente novamente.")+" Os dados anteriores continuam visíveis."}
    else{window.Sheets.disconnect();showLogin(error.message||"Não foi possível carregar o dashboard.")}
  }finally{button.disabled=!rows.length}
}
async function login(){
  const button=byId("loginButton");
  button.disabled=true;byId("loginError").hidden=true;
  try{
    await window.Sheets.connect();
    byId("login").hidden=true;byId("loading").hidden=false;
    await loadFinance(false);
  }catch(error){showLogin(error.message||"Não foi possível entrar.")}
  finally{button.disabled=false}
}
function logout(){
  window.Sheets.disconnect();selectedStatuses.clear();byId("refreshStatus").textContent="";
  byId("transactions").replaceChildren();
  showLogin("");
}
byId("yearFilter").addEventListener("change",(event)=>{selectedYear=event.target.value;setOptions(byId("monthFilter"),["Todos",...MONTHS],preferredMonth(selectedYear));render()});
byId("monthFilter").addEventListener("change",render);
byId("clearSituationFilters").addEventListener("click",()=>{selectedStatuses.clear();renderTransactions(selectedRows())});
for(const button of document.querySelectorAll(".table-sort"))button.addEventListener("click",()=>{
  const key=button.dataset.sortKey;
  transactionSort=key===transactionSort.key
    ?{key,direction:transactionSort.direction==="asc"?"desc":"asc"}
    :{key,direction:"asc"};
  renderTransactions(selectedRows());
});
window.addEventListener("resize",()=>{if(!byId("dashboard").hidden)renderMonthlyChart()});
byId("refreshButton").addEventListener("click",()=>loadFinance(true));
byId("transactionsToggle").addEventListener("click",()=>{
  const toggle=byId("transactionsToggle"),content=byId("transactionsContent");
  const expanded=toggle.getAttribute("aria-expanded")==="true";
  toggle.setAttribute("aria-expanded",String(!expanded));
  content.hidden=expanded;
  byId("transactionsToggleLabel").textContent=expanded?"Mostrar":"Ocultar";
  byId("transactionsToggleIcon").textContent=expanded?"⌄":"⌃";
});
byId("loginButton").addEventListener("click",login);
byId("logoutButton").addEventListener("click",logout);
showLogin("");
