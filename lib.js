(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Hydrolysis = factory();
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var KW = 1e-14;

  // acid and base are the strengths of the acid and the base the salt came from
  var SALTS = [
    { id: 'nacl', ar: 'كلوريد الصوديوم', en: 'Sodium chloride', formula: 'NaCl', acid: 'strong', base: 'strong', acidName: 'HCl', baseName: 'NaOH' },
    { id: 'kno3', ar: 'نترات البوتاسيوم', en: 'Potassium nitrate', formula: 'KNO3', acid: 'strong', base: 'strong', acidName: 'HNO3', baseName: 'KOH' },
    { id: 'acetate', ar: 'أسيتات الصوديوم', en: 'Sodium acetate', formula: 'CH3COONa', acid: 'weak', base: 'strong', acidName: 'CH3COOH', baseName: 'NaOH' },
    { id: 'carbonate', ar: 'كربونات الصوديوم', en: 'Sodium carbonate', formula: 'Na2CO3', acid: 'weak', base: 'strong', acidName: 'H2CO3', baseName: 'NaOH' },
    { id: 'ammonium', ar: 'كلوريد الأمونيوم', en: 'Ammonium chloride', formula: 'NH4Cl', acid: 'strong', base: 'weak', acidName: 'HCl', baseName: 'NH3' },
    { id: 'nh4acetate', ar: 'أسيتات الأمونيوم', en: 'Ammonium acetate', formula: 'CH3COONH4', acid: 'weak', base: 'weak', acidName: 'CH3COOH', baseName: 'NH3' }
  ];

  var TYPE_AR = { neutral: 'متعادل', acidic: 'حمضي', basic: 'قلوي', compare: 'بيتحدد بالمقارنة' };

  function num(v, name) {
    if (typeof v !== 'number' || !isFinite(v)) throw new Error('قيمة غير صالحة: ' + name);
    return v;
  }

  function positive(v, name, msg) {
    // an empty field is not a number: say what the field needs, not that it is unreadable
    if (v === undefined || v === null) throw new Error(msg);
    num(v, name);
    if (v <= 0) throw new Error(msg);
    return v;
  }

  function find(id) {
    for (var i = 0; i < SALTS.length; i++) if (SALTS[i].id === id) return SALTS[i];
    throw new Error('الملح ده مش في جدول الأملاح');
  }

  function list() {
    return SALTS.map(function (s) { return { id: s.id, ar: s.ar, formula: s.formula }; });
  }

  // the salt of a strong acid and a strong base does not hydrolyse at all
  function classify(id) {
    var s = find(id);
    var type, reason;
    if (s.acid === 'strong' && s.base === 'strong') {
      type = 'neutral';
      reason = 'الحمض والقاعدة الاتنين أقوياء، فالأيونات مابتتحللش والمحلول متعادل و pH = 7.';
    } else if (s.acid === 'weak' && s.base === 'strong') {
      type = 'basic';
      reason = 'الحمض ضعيف والقاعدة قوية، فالأيون السالب بيتحلل وبيطلع OH⁻ والمحلول قلوي.';
    } else if (s.acid === 'strong' && s.base === 'weak') {
      type = 'acidic';
      reason = 'الحمض قوي والقاعدة ضعيفة، فالأيون الموجب بيتحلل وبيطلع H⁺ والمحلول حمضي.';
    } else {
      type = 'compare';
      reason = 'الحمض والقاعدة الاتنين ضعيفين، فالأقوى فيهم هو اللي بيحدد حمضية المحلول.';
    }
    return {
      id: s.id, ar: s.ar, en: s.en, formula: s.formula,
      acid: s.acid, base: s.base, acidName: s.acidName, baseName: s.baseName,
      type: type, typeAr: TYPE_AR[type], reason: reason
    };
  }

  // Kh = Kw / Ka for the salt of a weak acid, Kw / Kb for the salt of a weak base
  function kh(k, Kw) {
    positive(k, 'ثابت التفكك', 'ثابت التفكك لازم يكون أكبر من صفر');
    var w = Kw === undefined ? KW : positive(Kw, 'حاصل الإذابة', 'حاصل الإذابة لازم يكون أكبر من صفر');
    return w / k;
  }

  function resolveType(s, Ka, Kb) {
    if (s.acid === 'strong' && s.base === 'strong') return 'neutral';
    if (s.acid === 'weak' && s.base === 'strong') return 'basic';
    if (s.acid === 'strong' && s.base === 'weak') return 'acidic';
    var a = positive(Ka, 'ثابت تفكك الحمض', 'ثابت تفكك الحمض لازم يكون أكبر من صفر');
    var b = positive(Kb, 'ثابت تفكك القاعدة', 'ثابت تفكك القاعدة لازم يكون أكبر من صفر');
    if (a > b) return 'acidic';
    if (b > a) return 'basic';
    return 'neutral';
  }

  // the degree of hydrolysis h = sqrt(Kh / c) and the pH that follows from it
  function saltSolution(opts) {
    opts = opts || {};
    var s = find(opts.id);
    var c = positive(opts.c, 'التركيز', 'التركيز لازم يكون أكبر من صفر');
    var Kw = opts.Kw === undefined ? KW : positive(opts.Kw, 'حاصل الإذابة', 'حاصل الإذابة لازم يكون أكبر من صفر');
    var type = resolveType(s, opts.Ka, opts.Kb);
    var out = { id: s.id, ar: s.ar, formula: s.formula, type: type, typeAr: TYPE_AR[type], concentration: c };
    if (type === 'neutral') {
      out.Kh = 0;
      out.degree = 0;
      out.ion = null;
      out.ionConc = 0;
      out.pH = -Math.log10(Math.sqrt(Kw));
      return out;
    }
    var constant;
    if (type === 'basic') {
      constant = positive(opts.Ka, 'ثابت تفكك الحمض', 'ثابت تفكك الحمض لازم يكون أكبر من صفر');
    } else {
      constant = positive(opts.Kb, 'ثابت تفكك القاعدة', 'ثابت تفكك القاعدة لازم يكون أكبر من صفر');
    }
    var Kh = Kw / constant;
    out.Kh = Kh;
    out.degree = Math.sqrt(Kh / c);
    out.ion = type === 'basic' ? 'OH' : 'H';
    out.ionConc = Math.sqrt(Kh * c);
    out.checkIonConc = out.degree * c;
    if (type === 'basic') {
      out.pOH = -Math.log10(out.ionConc);
      out.pH = -Math.log10(Kw) - out.pOH;
    } else {
      out.pH = -Math.log10(out.ionConc);
    }
    return out;
  }

  // ten times the water raises the degree of hydrolysis and pulls the pH toward 7
  function dilute(opts) {
    opts = opts || {};
    var c1 = positive(opts.c1, 'التركيز الأول', 'التركيز الأول لازم يكون أكبر من صفر');
    var c2 = positive(opts.c2, 'التركيز التاني', 'التركيز التاني لازم يكون أكبر من صفر');
    if (c2 >= c1) throw new Error('التخفيف لازم يكون لتركيز أقل من الأول');
    var first = saltSolution({ id: opts.id, c: c1, Ka: opts.Ka, Kb: opts.Kb, Kw: opts.Kw });
    var second = saltSolution({ id: opts.id, c: c2, Ka: opts.Ka, Kb: opts.Kb, Kw: opts.Kw });
    return {
      first: first,
      second: second,
      factor: c1 / c2,
      degreeRatio: first.degree === 0 ? 1 : second.degree / first.degree,
      movesTowardSeven: Math.abs(second.pH - 7) < Math.abs(first.pH - 7)
    };
  }

  return { list: list, classify: classify, kh: kh, saltSolution: saltSolution, dilute: dilute };
}));
