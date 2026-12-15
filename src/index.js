// Point d'entrée du paquet : déclare <simulateur-statut>.
import styles from './widget/styles.css'
import template from './widget/template.html'
import notes from './widget/notes.html'
import {LAW_PKG} from './generated/law.js'
import {mountSimulator} from './widget/ui.js'

const markup=`<style>${styles}</style>${template.replace('{{NOTES}}',()=>notes.replaceAll('{{LAW_PACKAGE}}',LAW_PKG.package.split('@')[1]))}`

class SimulateurStatut extends HTMLElement{
 connectedCallback(){
  if(this.shadowRoot)return
  const root=this.attachShadow({mode:'open'})
  root.innerHTML=markup
  mountSimulator(root)
 }
}
if(!customElements.get('simulateur-statut'))customElements.define('simulateur-statut',SimulateurStatut)
