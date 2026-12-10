/* written by tools/blender_rig/build_endings.py (blender-rig worktree): the victory and defeat strips of the branch forms
   are drawn in a roomier cell than their other animations, with their own frame counts. */
(function () {
  const B = window.BTK, E = {"jug3": {"cell": [160, 113], "anchor": [80, 109]}, "jug4": {"cell": [166, 108], "anchor": [83, 104]}, "jug5": {"cell": [176, 108], "anchor": [88, 104]}, "jug6": {"cell": [251, 135], "anchor": [125, 125]}, "nm3": {"cell": [157, 118], "anchor": [78, 114]}, "nm4": {"cell": [176, 111], "anchor": [88, 103]}, "nm5": {"cell": [183, 100], "anchor": [91, 96]}, "nm6": {"cell": [315, 183], "anchor": [157, 155]}};
  Object.keys(E).forEach(id => {
    const d = B.lineageForms[id]; if (!d) return; const c = E[id];
    Object.assign(d.anims.victory, c, { frames: 36, ticks: 4 }); Object.assign(d.anims.vidle, c, { frames: 16, ticks: 4 });
    Object.assign(d.anims.ko, c, { frames: 20, ticks: 4, loop: false });
  });
})();
