// 本機模擬入口：自動載入虛構資料，不呼叫 GAS。
import {mountArtworkWorkspace} from './workspace-ui.js';
import {createWorkspaceSession,SIM_ACTOR} from './workspace-sync.js';
mountArtworkWorkspace({openSession:createWorkspaceSession,actorLabel:SIM_ACTOR});
