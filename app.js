// FlowList - interactive ToDo app (vanilla JS)
// Uses localStorage, supports tags, priority, due date, drag & drop, import/export, search, filters, edit

const $ = sel => document.querySelector(sel);
const $$ = sel => document.querySelectorAll(sel);

let tasks = JSON.parse(localStorage.getItem('flow_tasks') || '[]');

const tasksWrap = $('#tasksWrap');
const addBtn = $('#addBtn');
const createPanel = $('#createPanel');
const taskForm = $('#taskForm');
const cancelBtn = $('#cancel');
const searchInput = $('#search');
const filter = $('#filter');
const sortSel = $('#sort');
const progressBar = $('#progressBar');
const doneCount = $('#doneCount');
const totalCount = $('#totalCount');
const exportBtn = $('#exportBtn');
const importBtn = $('#importBtn');
const fileInput = $('#fileInput');

addBtn.addEventListener('click', ()=> createPanel.classList.toggle('hidden')) ;
cancelBtn.addEventListener('click', ()=> { createPanel.classList.add('hidden'); taskForm.reset(); }) ;

taskForm.addEventListener('submit', e=>{
  e.preventDefault();
  const t = {
    id: Date.now(),
    title: $('#title').value.trim(),
    notes: $('#notes').value.trim(),
    due: $('#due').value || null,
    priority: $('#priority').value || 'medium',
    tags: ($('#tags').value || '').split(',').map(s=>s.trim()).filter(Boolean),
    done: false,
    created: Date.now()
  };
  tasks.unshift(t);
  saveAndRender();
  taskForm.reset();
  createPanel.classList.add('hidden');
});

function saveAndRender(){
  localStorage.setItem('flow_tasks', JSON.stringify(tasks));
  render();
}

function render(){
  tasksWrap.innerHTML = '';
  const filtered = applyFilterSortSearch(tasks);
  if(filtered.length===0){
    tasksWrap.innerHTML = '<div class="empty">No tasks yet — add one using + New Task</div>';
  }
  filtered.forEach(task => tasksWrap.appendChild(createTaskCard(task)));
  updateProgress();
  attachDnD();
}

function applyFilterSortSearch(arr){
  const q = searchInput.value.trim().toLowerCase();
  let res = arr.slice();
  const f = filter.value;
  if(f==='active') res = res.filter(t=>!t.done);
  if(f==='completed') res = res.filter(t=>t.done);
  if(f==='today') {
    const today = new Date().toISOString().slice(0,10);
    res = res.filter(t=>t.due===today);
  }
  if(q) res = res.filter(t=> t.title.toLowerCase().includes(q) || t.notes.toLowerCase().includes(q) || t.tags.join(' ').toLowerCase().includes(q));
  const s = sortSel.value;
  if(s==='created') res.sort((a,b)=>b.created - a.created);
  if(s==='due') res.sort((a,b)=> (a.due||'9999') > (b.due||'9999') ? 1 : -1);
  if(s==='priority') res.sort((a,b)=> priorityRank(b.priority) - priorityRank(a.priority));
  return res;
}
function priorityRank(p){ return p==='high'?3: p==='medium'?2:1; }

function createTaskCard(task){
  const tpl = document.getElementById('taskTemplate');
  const node = tpl.content.firstElementChild.cloneNode(true);
  node.dataset.id = task.id;
  node.querySelector('.task-title').textContent = task.title;
  node.querySelector('.task-tags').textContent = task.tags.map(t=>'#'+t).join(' ');
  const due = node.querySelector('.task-due');
  due.textContent = task.due ? (new Date(task.due)).toLocaleDateString() : '';
  const pr = node.querySelector('.task-priority');
  pr.textContent = task.priority;
  pr.classList.add(task.priority);
  const chk = node.querySelector('.chk');
  chk.checked = task.done;
  if(task.done) node.classList.add('done');
  chk.addEventListener('change', ()=> {
    task.done = chk.checked;
    saveAndRender();
  });
  node.querySelector('.del').addEventListener('click', ()=> {
    tasks = tasks.filter(t=>t.id!=task.id);
    saveAndRender();
  });
  node.querySelector('.edit').addEventListener('click', ()=> startEdit(task));
  node.addEventListener('dblclick', ()=> startEdit(task));
  node.addEventListener('dragstart', dragStart);
  node.addEventListener('dragend', dragEnd);
  return node;
}

function startEdit(task){
  createPanel.classList.remove('hidden');
  $('#title').value = task.title;
  $('#notes').value = task.notes;
  $('#due').value = task.due || '';
  $('#priority').value = task.priority;
  $('#tags').value = task.tags.join(', ');
  const handler = function(e){
    e.preventDefault();
    task.title = $('#title').value.trim();
    task.notes = $('#notes').value.trim();
    task.due = $('#due').value || null;
    task.priority = $('#priority').value;
    task.tags = ($('#tags').value||'').split(',').map(s=>s.trim()).filter(Boolean);
    saveAndRender();
    taskForm.removeEventListener('submit', handler);
    taskForm.addEventListener('submit', normalSubmit);
    taskForm.reset();
    createPanel.classList.add('hidden');
  };
  const normalSubmit = taskForm.__normal || ((e)=>{});
  if(!taskForm.__normal) taskForm.__normal = function(e){ e.preventDefault(); };
  taskForm.removeEventListener('submit', taskForm.__normal);
  taskForm.addEventListener('submit', handler);
}

function attachDnD(){
  const items = tasksWrap.querySelectorAll('.task');
  items.forEach(it => {
    it.addEventListener('dragover', e=>{
      e.preventDefault();
      it.classList.add('drag-over');
    });
    it.addEventListener('dragleave', ()=> it.classList.remove('drag-over'));
    it.addEventListener('drop', e=>{
      e.preventDefault();
      const id = e.dataTransfer.getData('text/plain');
      reorder(parseInt(id), parseInt(it.dataset.id));
      it.classList.remove('drag-over');
    });
  });
}
function dragStart(e){
  e.dataTransfer.setData('text/plain', e.currentTarget.dataset.id);
  e.currentTarget.classList.add('dragging');
}
function dragEnd(e){
  e.currentTarget.classList.remove('dragging');
}
function reorder(dragId, dropId){
  const from = tasks.findIndex(t=>t.id===dragId);
  const to = tasks.findIndex(t=>t.id===dropId);
  if(from<0||to<0) return;
  const [item] = tasks.splice(from,1);
  tasks.splice(to,0,item);
  saveAndRender();
}

function updateProgress(){
  const total = tasks.length;
  const done = tasks.filter(t=>t.done).length;
  totalCount.textContent = total;
  doneCount.textContent = done;
  const pct = total===0?0: Math.round((done/total)*100);
  progressBar.style.width = pct + '%';
}

searchInput.addEventListener('input', ()=> render());
filter.addEventListener('change', ()=> render());
sortSel.addEventListener('change', ()=> render());

exportBtn.addEventListener('click', ()=> {
  const data = JSON.stringify(tasks, null, 2);
  const blob = new Blob([data], {type:'application/json'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = 'flowlist_tasks.json'; a.click();
  URL.revokeObjectURL(url);
});
importBtn.addEventListener('click', ()=> fileInput.click());
fileInput.addEventListener('change', (e)=> {
  const file = e.target.files[0];
  if(!file) return;
  const reader = new FileReader();
  reader.onload = ()=> {
    try{
      const imported = JSON.parse(reader.result);
      if(Array.isArray(imported)){
        tasks = imported.concat(tasks);
        saveAndRender();
      } else alert('Invalid file');
    }catch(err){ alert('Parse error') }
  };
  reader.readAsText(file);
});

if(tasks.length===0){
  tasks = [
    {id: Date.now()+1, title:'Welcome to FlowList — tap + New Task', notes:'Try adding a task, tag it, set due date, drag to reorder', due:null, priority:'medium', tags:['welcome'], done:false, created:Date.now()+1}
  ];
  saveAndRender();
}

render();
