// 六頁共用空狀態與確認快照映射，不包含任何模擬種子或伺服器。
// 登記人顯示文字僅供表單本機檢核，實際稽核始終由伺服器提供。
export function emptyWorkspace(){return {products:[],batches:[],entries:[],stores:[],projects:[],templates:[],people:[]};}
export function workspaceDisplayState(snapshot,actorLabel){return {...snapshot.state,people:[actorLabel],projects:snapshot.state.projects.map(p=>({...p,previewOwner:p.createdBy}))};}
