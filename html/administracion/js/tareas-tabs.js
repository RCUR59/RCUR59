(() => {
  const tabs=[...document.querySelectorAll(".task-page-tab[role='tab']")];
  const panels=tabs.map(tab=>document.getElementById(tab.getAttribute("aria-controls"))).filter(Boolean);
  if(!tabs.length||panels.length!==tabs.length)return;
  function activate(tab,writeHash=false){
    tabs.forEach(item=>{
      const selected=item===tab;
      item.setAttribute("aria-selected",String(selected));
      item.tabIndex=selected?0:-1;
      const panel=document.getElementById(item.getAttribute("aria-controls"));
      if(panel)panel.hidden=!selected;
    });
    if(writeHash)history.replaceState(null,"",location.pathname+location.search+"#"+tab.getAttribute("aria-controls"));
  }
  tabs.forEach((tab,index)=>{
    tab.addEventListener("click",()=>activate(tab,true));
    tab.addEventListener("keydown",event=>{
      let next=index;
      if(event.key==="ArrowRight")next=(index+1)%tabs.length;
      else if(event.key==="ArrowLeft")next=(index-1+tabs.length)%tabs.length;
      else if(event.key==="Home")next=0;
      else if(event.key==="End")next=tabs.length-1;
      else return;
      event.preventDefault();
      tabs[next].focus();
      activate(tabs[next],true);
    });
  });
  const requested=location.hash?document.querySelector(".task-page-tab[aria-controls='"+CSS.escape(location.hash.slice(1))+"']"):null;
  activate(requested||tabs[0],false);
})();
