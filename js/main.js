// @ts-check
/**
 * Raíz de composición: crea los modelos, las vistas y el controlador
 * principal, y los conecta. Es el único archivo que conoce a todos.
 */
import { SceneModel } from './model/SceneModel.js';
import { SettingsModel } from './model/SettingsModel.js';
import { CanvasView } from './view/CanvasView.js';
import { NavbarView } from './view/NavbarView.js';
import { SidebarView } from './view/SidebarView.js';
import { PropertiesView } from './view/PropertiesView.js';
import { StatusView } from './view/StatusView.js';
import { AppController } from './controller/AppController.js';

const app = new AppController({
  scene: new SceneModel(),
  settings: new SettingsModel(),
  canvas: new CanvasView(/** @type {HTMLCanvasElement} */ (document.getElementById('canvas'))),
  navbar: new NavbarView(),
  sidebar: new SidebarView(),
  properties: new PropertiesView(),
  status: new StatusView(),
});

app.start();
