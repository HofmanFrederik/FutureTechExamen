// Eigen toolbox-categorie: een afgerond kleurblokje in plaats van Blockly's vierkante rand.
import * as Blockly from 'blockly';

class RoundedCategory extends Blockly.ToolboxCategory {
  /** Geeft de categoriekleur door aan CSS (zie blockly.css). */
  addColourBorder_(colour) {
    this.rowDiv_.style.setProperty('--da-category-colour', colour);
  }
}

Blockly.registry.register(
  Blockly.registry.Type.TOOLBOX_ITEM,
  Blockly.ToolboxCategory.registrationName,
  RoundedCategory,
  true, // vervangt de standaardcategorie
);
