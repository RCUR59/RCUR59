(() => {
  const root=document.getElementById("dashboardShell"),collapseButton=document.getElementById("sidebarToggle"),themeButton=document.getElementById("themeToggle"),search=document.getElementById("moduleSearch"),noResults=document.getElementById("noResults");
  if(!root||!collapseButton||!themeButton)return;
  const sidebarKey="administrador.tablero.sidebarCollapsed";
  let collapsed=false;
  try{const saved=localStorage.getItem(sidebarKey);collapsed=saved===null?window.matchMedia("(max-width: 850px)").matches:saved==="1"}catch{collapsed=window.matchMedia("(max-width: 850px)").matches}
  function setSidebar(isCollapsed,save=true){root.classList.toggle("is-collapsed",isCollapsed);collapseButton.setAttribute("aria-expanded",String(!isCollapsed));collapseButton.setAttribute("aria-label",isCollapsed?"Expandir menú lateral":"Contraer menú lateral");collapseButton.title=isCollapsed?"Expandir menú":"Contraer menú";if(save)try{localStorage.setItem(sidebarKey,isCollapsed?"1":"0")}catch{}}
  setSidebar(collapsed,false);collapseButton.addEventListener("click",()=>setSidebar(!root.classList.contains("is-collapsed")));
  function setTheme(mode,save=true){const dark=mode==="dark";document.documentElement.dataset.theme=dark?"dark":"light";const label=dark?"Cambiar a modo claro":"Cambiar a modo oscuro";themeButton.setAttribute("aria-label",label);themeButton.title=label;const meta=document.querySelector('meta[name="theme-color"]');if(meta)meta.content=dark?"#111722":"#f3f5f9";if(save)try{localStorage.setItem("administrador.proyectos.theme",dark?"dark":"light")}catch{}}
  let currentTheme="light";try{currentTheme=localStorage.getItem("administrador.proyectos.theme")||"light"}catch{}setTheme(currentTheme,false);themeButton.addEventListener("click",()=>setTheme(document.documentElement.dataset.theme==="dark"?"light":"dark"));
  if(search){const widgets=[...root.querySelectorAll(".module-widget,.focus-widget")];search.addEventListener("input",()=>{const query=search.value.trim().toLocaleLowerCase("es");let visible=0;for(const widget of widgets){const text=(widget.dataset.search||"")+" "+(widget.textContent||"");const match=!query||text.toLocaleLowerCase("es").includes(query);widget.hidden=!match;if(match)visible++}if(noResults)noResults.hidden=visible>0})}
  const links=[...root.querySelectorAll(".nav-item")];links.forEach(link=>link.addEventListener("click",()=>{links.forEach(item=>{item.classList.remove("active");item.removeAttribute("aria-current")});link.classList.add("active");link.setAttribute("aria-current","page")}));
})();
