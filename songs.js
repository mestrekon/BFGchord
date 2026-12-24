"use strict";

const songCopy = {
  tr: {
    pageTitle:"BFGchord | Şarkı analizi",skip:"Analize geç",saved:"Kaydedilenler",version:"Şarkı analizi",eyebrow:"KAYITTAN AKORLARA",title:"Kaydı aç. Akorları keşfet.",
    intro:"Ses dosyanı incele, olası akorları düzelt ve gitar çalışma alanındaki kitaplığına kaydet.",experimental:"Deneysel analiz · sonuçları kontrol et",inputTitle:"Analiz kaynağı",back:"Gitar çalışma alanı",
    urlLabel:"Şarkı bağlantısı · isteğe bağlı",urlHint:"Bağlantı yalnızca kayda referans olur. Analiz için aşağıdan ses dosyasını seç; bağlantıdan ses indirilmez.",
    fileLabel:"Ses dosyası seç",fileHint:"En fazla 25 MB ve 8 dakika, mono/stereo. Dosya sunucuya yüklenmez; bu cihazda işlenir.",analyze:"Dosyayı analiz et",cancelAnalysis:"Analizi durdur",
    resultsEyebrow:"İNCELE VE DÜZELT",resultsTitle:"Olası akorlar",resultHint:"Bu bir tahmindir; özellikle vokal, davul ve yoğun mikslerde hata olabilir. Eşleşme puanı doğruluk olasılığı değildir. Sessiz ve belirsiz bölümler doldurulmaz.",
    first16:"İlk 16 akoru seç",clearSelection:"Seçimi temizle",select:"Seç",time:"Zaman",chord:"Olası akor",match:"Eşleşme",correct:"Düzelt",previous:"Önceki",next:"Sonraki",
    saveSequence:"Seçimi dizi olarak kaydet",saveChord:"Seçili akoru kaydet",openSaved:"Kaydedilenleri aç",saveHint:"Bir kayıtta en fazla 16 akor bulunur; uzun şarkıları bölümler halinde kaydet. Gitar şekilleri ve oktavları uyarlanır; kaydedilen dizi mevcut dört vuruşluk ritimle çalar.",
    methodTitle:"Analiz nasıl çalışıyor?",method:"Kayıt kısa pencerelere ayrılır. FFT ile bulunan frekanslar 12 nota sınıfına toplanır ve 10 temel akor türüyle karşılaştırılır. Zamanlar yaklaşık; kayıt düzeni ve enstrümanlar sonucu etkiler. Tonik ve akor türünü elle düzeltebilirsin.",
    privacy:"Ses dosyası veya PCM verisi kaydedilmez. Yalnızca sen Kaydet dediğinde seçili akorlar, dosya adı ve varsa referans bağlantısı bu tarayıcıda saklanır.",footer:"Merakla tasarlandı. Müzikle gelişiyor.",
    saveTitle:"Kitaplığa kaydet",name:"Kayıt adı",cancel:"Vazgeç",save:"Kaydet",silence:"Sessizlik",unknown:"Belirsiz",review:"Kontrol et",corrected:"Elle düzeltildi",root:"Tonik",type:"Akor türü",
    selected:n=>`${n} / 16 seçili`,page:(a,b)=>`${a} / ${b}`,row:n=>`${n}. bölüm`,decoding:"Dosya açılıyor…",checking:"Dosya süresi kontrol ediliyor…",analyzing:n=>`Akorlar inceleniyor · %${n}`,
    ready:(n,d)=>`${SongTools.time(d)} · ${n} olası akor bölümü bulundu. Kaydetmeden önce kontrol et.`,cancelled:"Analiz durduruldu.",noChords:"Bu kayıtta desteklenen akorlarla yeterli eşleşme bulunamadı. Belirsiz bölümleri inceleyip elle düzeltebilirsin.",
    savedMessage:name=>`“${name}” Kaydedilenler alanına eklendi.`,
    errors:{ file:"Bir ses dosyası seç.",size:"Dosya 25 MB sınırını aşıyor.",duration:"Kayıt 0,5 saniye ile 8 dakika arasında olmalı.",decode:"Ses dosyası açılamadı. Tarayıcının desteklediği WAV, MP3 veya başka bir ses biçimi dene.",channels:"Bu sürüm mono veya stereo kayıtları destekliyor.",unsupported:"Bu tarayıcı yerel ses analizini desteklemiyor.",reference:"Geçerli bir HTTPS Spotify parça, YouTube Music veya YouTube video bağlantısı yaz.",analysis:"Analiz tamamlanamadı. Daha kısa bir kayıtla tekrar dene.",selection:"En fazla 16 akor seçebilirsin.",read:"Tarayıcıdaki kayıt alanı okunamıyor.",format:"Mevcut kayıt verisi okunamıyor. Üzerine yazılmadı.",write:"Kayıt saklanamadı. Tarayıcı depolama iznini ve boş alanı kontrol et.",space:"Kayıt alanı dolu. Eski bir kaydı kaldırıp tekrar dene.",limit:"Kitaplıkta en fazla 100 kayıt saklanabilir.",duplicate:"Aynı türde bu adla bir kayıt var. Farklı bir ad yaz.",title:"1–80 karakterlik bir kayıt adı yaz.",voicing:"Bu akor için gitar şekli oluşturulamadı."}
  },
  en: {
    pageTitle:"BFGchord | Song analysis",skip:"Skip to analysis",saved:"Saved library",version:"Song analysis",eyebrow:"FROM RECORDING TO CHORDS",title:"Open a recording. Explore its chords.",
    intro:"Inspect your audio file, correct likely chords, and save them to your guitar workspace library.",experimental:"Experimental analysis · review the results",inputTitle:"Analysis source",back:"Guitar workspace",
    urlLabel:"Song link · optional",urlHint:"The link is a reference for your saved entry. Choose an audio file below to analyze; audio is not downloaded from the link.",
    fileLabel:"Choose an audio file",fileHint:"Up to 25 MB and 8 minutes, mono/stereo. The file stays on this device and is not uploaded to a server.",analyze:"Analyze file",cancelAnalysis:"Cancel analysis",
    resultsEyebrow:"REVIEW AND CORRECT",resultsTitle:"Likely chords",resultHint:"These are estimates; vocals, drums, and dense mixes can cause mistakes. Match score is not a probability of correctness. Silent and uncertain sections are not filled in.",
    first16:"Select first 16 chords",clearSelection:"Clear selection",select:"Select",time:"Time",chord:"Likely chord",match:"Match",correct:"Correct",previous:"Previous",next:"Next",
    saveSequence:"Save selection as sequence",saveChord:"Save selected chord",openSaved:"Open saved library",saveHint:"Each entry holds up to 16 chords; save longer songs in sections. Guitar voicings and octaves are adapted; the saved sequence uses the existing four-beat playback rhythm.",
    methodTitle:"How does analysis work?",method:"The recording is divided into short windows. FFT frequencies are folded into 12 pitch classes and compared with 10 basic chord types. Times are approximate; recording and instrumentation affect the result. You can correct the root and chord type.",
    privacy:"Audio files and PCM are not stored. Only when you press Save are selected chords, the filename, and an optional reference link kept in this browser.",footer:"Built with curiosity. Shaped by music.",
    saveTitle:"Save to library",name:"Name",cancel:"Cancel",save:"Save",silence:"Silence",unknown:"Uncertain",review:"Review",corrected:"Manually corrected",root:"Root",type:"Chord type",
    selected:n=>`${n} / 16 selected`,page:(a,b)=>`${a} / ${b}`,row:n=>`Section ${n}`,decoding:"Decoding file…",checking:"Checking recording length…",analyzing:n=>`Analyzing chords · ${n}%`,
    ready:(n,d)=>`${SongTools.time(d)} · ${n} likely chord ${n===1?"section":"sections"} found. Review before saving.`,cancelled:"Analysis cancelled.",noChords:"No supported chords matched well enough. Inspect uncertain sections and correct them manually if needed.",
    savedMessage:name=>`“${name}” added to Saved library.`,
    errors:{file:"Choose an audio file.",size:"The file exceeds 25 MB.",duration:"The recording must be between 0.5 seconds and 8 minutes.",decode:"Could not decode the audio file. Try WAV, MP3, or another format supported by your browser.",channels:"This release supports mono or stereo recordings.",unsupported:"Local audio analysis is unavailable in this browser.",reference:"Enter a valid HTTPS Spotify track, YouTube Music, or YouTube video URL.",analysis:"Analysis could not finish. Try a shorter recording.",selection:"You can select up to 16 chords.",read:"Browser storage could not be read.",format:"Existing saved data could not be read. It was not overwritten.",write:"Could not save. Check storage permissions and available space.",space:"Storage is full. Remove an old entry and try again.",limit:"The library holds up to 100 entries.",duplicate:"An entry of this type already has that name. Choose another name.",title:"Enter a name with 1–80 characters.",voicing:"A guitar voicing could not be created for this chord."}
  }
};

const songUI = Object.fromEntries(["form","url","file","analyze","cancel","status","progress","results","duration","rows","selected-count","select-first","clear-selection","previous","next","page-number","save-progression","save-chord","save-dialog","save-form","save-preview","save-name","save-error","save-cancel","library-count"].map(name=>[name,document.querySelector(`#song-${name}`)]));
let songLanguage = "tr";
try { const prefs = JSON.parse(localStorage.getItem("bfgchord.preferences") ?? localStorage.getItem("chordlab.preferences")); if (["tr","en"].includes(prefs?.language)) songLanguage=prefs.language; } catch {}
const songState = { file:null, result:null, selected:new Set(), page:0, busy:false, generation:0, worker:null, analysisCancel:null, metadataCancel:null, message:null, pending:null };
const songStorage = {getItem:key=>localStorage.getItem(key),setItem:(key,value)=>localStorage.setItem(key,value)};
const pageSize = 30;
const st = (key,...args) => typeof songCopy[songLanguage][key] === "function" ? songCopy[songLanguage][key](...args) : songCopy[songLanguage][key];
function element(tag,className,text) { const node=document.createElement(tag); if(className)node.className=className; if(text!==undefined)node.textContent=text; return node; }
function notice(key,...args) { songState.message={key,args}; renderMessage(); }
function showError(code) { songState.message={error:code}; renderMessage(); }
function renderMessage() { const m=songState.message; songUI.status.classList.toggle("is-error",Boolean(m?.error)); songUI.status.textContent=m?.error ? st("errors")[m.error]??st("errors").analysis : m ? st(m.key,...m.args) : ""; }
function libraryCount() { const data=SavedLibrary.read(songStorage); songUI["library-count"].textContent=data.error?"—":data.items.length; }
function renderLanguage() {
  document.documentElement.lang=songLanguage; document.title=st("pageTitle");
  document.querySelectorAll("[data-i18n]").forEach(node=>{node.textContent=st(node.dataset.i18n);});
  document.querySelectorAll("[data-language]").forEach(button=>button.setAttribute("aria-pressed",String(button.dataset.language===songLanguage)));
  document.querySelector("#guitar-link").setAttribute("aria-label",st("back")); document.querySelector("#guitar-link").title=st("back");
  songUI.progress.setAttribute("aria-label",st("analyze")); document.querySelector(".song-table-scroll").setAttribute("aria-label",st("resultsTitle"));
  renderMessage(); renderResults(); libraryCount();
}
function setBusy(busy) { songState.busy=busy; songUI.file.disabled=busy; songUI.url.disabled=busy; songUI.analyze.disabled=busy||!songState.file; songUI.cancel.disabled=!busy; songUI.progress.hidden=!busy; }
function clearResults() { songState.result=null; songState.selected.clear(); songState.page=0; songUI.results.hidden=true; songUI.rows.replaceChildren(); }
function cancelAnalysis(show=true) {
  songState.generation++; songState.analysisCancel?.(); songState.analysisCancel=null; songState.worker?.terminate(); songState.worker=null;
  songState.metadataCancel?.(); songState.metadataCancel=null; setBusy(false);
  if(show)notice("cancelled");
}
function metadata(file) {
  return new Promise((resolve,reject)=>{
    const url=URL.createObjectURL(file), audio=document.createElement("audio"); let done=false;
    const timeout=setTimeout(()=>finish(new Error("decode")),15000);
    function finish(error) {
      if(done)return; done=true; clearTimeout(timeout); const duration=audio.duration;
      audio.removeAttribute("src"); audio.load(); URL.revokeObjectURL(url); songState.metadataCancel=null;
      if(error)reject(error); else resolve(duration);
    }
    songState.metadataCancel=()=>finish(new Error("cancelled"));
    audio.preload="metadata"; audio.onloadedmetadata=()=>finish(); audio.onerror=()=>finish(new Error("decode")); audio.src=url;
  });
}
function mono(buffer) {
  const left=buffer.getChannelData(0), right=buffer.numberOfChannels===2?buffer.getChannelData(1):left;
  let le=0,re=0,me=0;
  for(let i=0;i<left.length;i+=Math.max(1,Math.floor(left.length/10000))) {le+=left[i]**2;re+=right[i]**2;me+=((left[i]+right[i])/2)**2;}
  const chosen=me<Math.max(le,re)*.15?(le>=re?left:right):null;
  return Float32Array.from(left,(value,index)=>chosen?chosen[index]:(value+right[index])/2);
}
function analyzePCM(samples,rate,token) {
  const fallback=()=>SongAnalyzer.analyze(samples,rate,progress=>{if(token!==songState.generation)throw new Error("cancelled");notice("analyzing",progress);songUI.progress.value=progress;});
  if(!window.Worker) return fallback();
  let worker;
  try {worker=new Worker("./song-worker.js?v=0.6U");} catch {return fallback();}
  return new Promise((resolve,reject)=>{
    songState.worker=worker;let settled=false;
    function finish(error,result){if(settled)return;settled=true;worker.terminate();if(songState.worker===worker){songState.worker=null;songState.analysisCancel=null;}if(error)reject(error);else resolve(result);}
    songState.analysisCancel=()=>finish(new Error("cancelled"));
    worker.onmessage=event=>{
      if(token!==songState.generation)return;
      if(event.data.error)finish(new Error("analysis"));
      else if(event.data.result)finish(null,event.data.result);
      else if(Number.isFinite(event.data.progress)){notice("analyzing",event.data.progress);songUI.progress.value=event.data.progress;}
    };
    worker.onerror=()=>finish(new Error("analysis"));
    try {worker.postMessage({samples,sampleRate:rate},[samples.buffer]);}catch {finish(new Error("analysis"));}
  });
}
songUI.form.addEventListener("submit",async event=>{
  event.preventDefault(); if(songState.busy)return;
  const file=songState.file;
  try { SongTools.reference(songUI.url.value); songUI.url.removeAttribute("aria-invalid"); } catch {songUI.url.setAttribute("aria-invalid","true");showError("reference");songUI.url.focus();return;}
  if(!file){showError("file");return;} if(file.size>SongAnalyzer.limits.bytes){showError("size");return;}
  const Offline=window.OfflineAudioContext??window.webkitOfflineAudioContext;
  if(!Offline){showError("unsupported");return;}
  const token=++songState.generation; clearResults(); setBusy(true); songUI.progress.value=0; notice("checking");
  try {
    const duration=await metadata(file); if(token!==songState.generation)return;
    if(!Number.isFinite(duration)||duration<.5||duration>SongAnalyzer.limits.seconds)throw new Error("duration");
    notice("decoding"); const bytes=await file.arrayBuffer(); if(token!==songState.generation)return;
    const context=new Offline(1,1,SongAnalyzer.limits.sampleRate);
    const buffer=await context.decodeAudioData(bytes); if(token!==songState.generation)return;
    if(buffer.duration<.5||buffer.duration>SongAnalyzer.limits.seconds)throw new Error("duration");
    if(buffer.numberOfChannels>2)throw new Error("channels");
    const result=await analyzePCM(mono(buffer),buffer.sampleRate,token); if(token!==songState.generation)return;
    songState.result=result; const count=result.segments.filter(segment=>segment.kind==="chord").length;
    notice(count?"ready":"noChords",count,result.duration); renderResults();
  } catch(error) {if(token===songState.generation)showError(st("errors")[error.message]?error.message:"decode");}
  finally {if(token===songState.generation)setBusy(false);}
});
songUI.file.addEventListener("change",()=>{cancelAnalysis(false);songState.file=songUI.file.files[0]??null;clearResults();songState.message=null;renderMessage();setBusy(false);});
songUI.url.addEventListener("input",()=>songUI.url.removeAttribute("aria-invalid"));
songUI.cancel.addEventListener("click",()=>cancelAnalysis());

function selectionControls() {
  const count=songState.selected.size;
  songUI["selected-count"].textContent=st("selected",count);
  songUI["save-progression"].disabled=!count; songUI["save-chord"].disabled=count!==1;
  songUI["clear-selection"].disabled=!count;
}
function renderResults() {
  if(!songState.result)return;
  songUI.results.hidden=false; const {segments,duration}=songState.result;
  songUI.duration.textContent=SongTools.time(duration);
  const pages=Math.max(1,Math.ceil(segments.length/pageSize));
  songState.page=Math.max(0,Math.min(songState.page,pages-1));
  songUI["page-number"].textContent=st("page",songState.page+1,pages);
  songUI.previous.disabled=songState.page===0;songUI.next.disabled=songState.page===pages-1;
  songUI["select-first"].disabled=!segments.some(segment=>segment.kind==="chord");
  const fragment=document.createDocumentFragment();
  segments.slice(songState.page*pageSize,(songState.page+1)*pageSize).forEach((segment,offset)=>{
    const index=songState.page*pageSize+offset, tr=element("tr");tr.dataset.segment=index;tr.classList.toggle("is-selected",songState.selected.has(index));
    const select=element("td"),check=element("input");check.type="checkbox";check.checked=songState.selected.has(index);check.disabled=segment.kind!=="chord";check.dataset.segmentSelect=index;check.setAttribute("aria-label",`${st("select")} · ${st("row",index+1)}`);select.append(check);
    const timing=element("td","",`${SongTools.time(segment.start)} – ${SongTools.time(segment.end)}`);
    const name=element("td"),title=segment.kind==="chord"?SongAnalyzer.label(segment.root,segment.templateId):st(segment.kind==="silence"?"silence":"unknown");
    name.append(element("strong","",title)); if(segment.corrected||segment.uncertain&&segment.kind==="chord")name.append(element("small","",st(segment.corrected?"corrected":"review")));
    const score=element("td","",segment.kind==="chord"&&!segment.corrected?`${Math.round(segment.score*100)}%`:"—"),correction=element("td");
    if(segment.kind!=="silence") {
      const group=element("div","song-correction"),root=element("select"),type=element("select");root.dataset.segmentRoot=index;type.dataset.segmentType=index;
      root.setAttribute("aria-label",`${st("root")} · ${st("row",index+1)}`);type.setAttribute("aria-label",`${st("type")} · ${st("row",index+1)}`);
      const empty=element("option","","—");empty.value="";root.append(empty);
      for(let pitch=0;pitch<12;pitch++){const option=element("option","",ChordAnalyzer.getPitchName(pitch));option.value=pitch;root.append(option);}
      for(const pattern of SongAnalyzer.patterns){const template=ChordAnalyzer.templates.find(item=>item.id===pattern.id);const option=element("option","",template.names[songLanguage]);option.value=pattern.id;type.append(option);}
      root.value=segment.root??"";type.value=segment.templateId??"major";group.append(root,type);correction.append(group);
    } else correction.textContent="—";
    tr.append(select,timing,name,score,correction);fragment.append(tr);
  });
  songUI.rows.replaceChildren(fragment);selectionControls();
}
songUI.rows.addEventListener("change",event=>{
  const target=event.target;
  if(target.dataset.segmentSelect!==undefined){const index=Number(target.dataset.segmentSelect);if(target.checked&&songState.selected.size>=16){target.checked=false;showError("selection");return;}if(target.checked)songState.selected.add(index);else songState.selected.delete(index);target.closest("tr").classList.toggle("is-selected",target.checked);selectionControls();return;}
  const index=Number(target.dataset.segmentRoot??target.dataset.segmentType);
  if(!Number.isInteger(index)||!songState.result?.segments[index])return;
  const segment=songState.result.segments[index],row=target.closest("tr"),root=row.querySelector("[data-segment-root]").value,type=row.querySelector("[data-segment-type]").value;
  segment.kind=root===""?"unknown":"chord";segment.root=root===""?undefined:Number(root);segment.templateId=type;segment.corrected=true;
  if(segment.kind!=="chord")songState.selected.delete(index);renderResults();
  songUI.rows.querySelector(`[data-${target.dataset.segmentRoot!==undefined?"segment-root":"segment-type"}="${index}"]`)?.focus({preventScroll:true});
});
songUI["select-first"].addEventListener("click",()=>{songState.selected=new Set(songState.result.segments.flatMap((segment,index)=>segment.kind==="chord"?[index]:[]).slice(0,16));renderResults();});
songUI["clear-selection"].addEventListener("click",()=>{songState.selected.clear();renderResults();});
songUI.previous.addEventListener("click",()=>{songState.page--;renderResults();});songUI.next.addEventListener("click",()=>{songState.page++;renderResults();});

function openSave(kind) {
  if(!songState.selected.size||kind==="chord"&&songState.selected.size!==1)return;
  try {
    const reference=SongTools.reference(songUI.url.value);
    const steps=[...songState.selected].sort((a,b)=>a-b).map(index=>{const segment=songState.result.segments[index];return SongTools.snapshot(segment.root,segment.templateId);});
    songState.pending={kind,steps,source:{file:songState.file.name.slice(0,180),url:reference?.url??null}};
    songUI["save-preview"].textContent=steps.map(step=>step.label).join(" → ");songUI["save-error"].textContent="";
    songUI["save-name"].value=(songState.file.name.replace(/\.[^.]+$/,"")+(kind==="chord"?` · ${steps[0].label}`:"")).slice(0,80);
    songUI["save-dialog"].showModal();songUI["save-name"].focus();songUI["save-name"].select();
  } catch(error){showError(error.message==="reference"?"reference":"voicing");}
}
songUI["save-progression"].addEventListener("click",()=>openSave("progression"));songUI["save-chord"].addEventListener("click",()=>openSave("chord"));
songUI["save-cancel"].addEventListener("click",()=>songUI["save-dialog"].close());songUI["save-dialog"].addEventListener("close",()=>{songState.pending=null;});
songUI["save-form"].addEventListener("submit",event=>{
  event.preventDefault();if(!songState.pending)return;const title=songUI["save-name"].value.trim();
  try {
    if(!title)throw new SavedLibrary.LibraryError("title");
    const now=Date.now();SavedLibrary.add(songStorage,{...songState.pending,id:`song-${now.toString(36)}-${Math.random().toString(36).slice(2,12)}`,title,createdAt:now,updatedAt:now,keyId:null});
    songUI["save-dialog"].close();notice("savedMessage",title);libraryCount();
  } catch(error){songUI["save-error"].textContent=st("errors")[error.code]??st("errors").write;}
});
document.querySelectorAll("[data-language]").forEach(button=>button.addEventListener("click",()=>{
  songLanguage=button.dataset.language;
  try {const parsed=JSON.parse(localStorage.getItem("bfgchord.preferences")??"{}");const prefs=parsed&&typeof parsed==="object"&&!Array.isArray(parsed)?parsed:{};localStorage.setItem("bfgchord.preferences",JSON.stringify({...prefs,language:songLanguage}));}catch{}
  renderLanguage();
}));
window.addEventListener("storage",event=>{if(event.key===SavedLibrary.key||event.key===null)libraryCount();});
window.addEventListener("pageshow",libraryCount);
window.addEventListener("pagehide",()=>cancelAnalysis(false));
renderLanguage();setBusy(false);
