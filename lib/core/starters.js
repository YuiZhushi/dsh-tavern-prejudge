// 「建立規則」的三種起點（設計.md §10.2、介面.md §8.3.2）：都只放規則，沒有設定（編輯器只放規則）。
// - blank：只有 format、version 和空的 stages。
// - simple：市集討價還價（聲明規格.md 附錄，和那裡的 JSON 一字不差）。
// - complex：測試卡「森林採集」聲明裡規則的部分（test/cards/forest-herbs.card.json，拿掉 polish.enabled）。
// 三份都要通過載入檢查；test/core/starters.test.mjs 也檢查它們和規格附錄、測試卡一致。

export const STARTER_IDS = ['blank', 'simple', 'complex']

const BLANK = {
  "format": "dsh-prejudge",
  "version": 1,
  "stages": []
}

const SIMPLE = {
  "format": "dsh-prejudge",
  "version": 1,
  "const": {
    "熟客門檻": 60,
    "讓價表": {
      "1-2": 2,
      "3-5": 5,
      "6+": 10
    }
  },
  "materials": {
    "最近劇情": {
      "from": "story",
      "turns": 2,
      "max": 1500
    },
    "老周性格": {
      "from": "worldbook",
      "titles": [
        "[裁定]老周·性格"
      ]
    },
    "目前狀態": {
      "from": "note",
      "text": "主角的錢包：@{mvu.主角.金幣} 枚銅板\n老周對主角的好感：@{mvu.老周.好感}"
    },
    "讓價標準": {
      "from": "note",
      "text": "@if(mvu.老周.好感 >= const.熟客門檻)老周把主角當熟客，殺價時願意多讓一點。@else老周跟主角還不熟，不太肯讓價。@end"
    },
    "召回世界書": {
      "from": "recalled"
    }
  },
  "stages": [
    {
      "id": "route",
      "type": "fuzzy",
      "judgments": [
        {
          "id": "kind",
          "ask": "玩家這輪主要在做什麼？",
          "type": "single",
          "options": {
            "haggle": "跟老周討價還價",
            "other": "其他"
          },
          "context": [
            "最近劇情"
          ],
          "default": "other"
        }
      ]
    },
    {
      "id": "haggle",
      "type": "fuzzy",
      "when": "@{route.kind == 'haggle'}",
      "judgments": [
        {
          "id": "offer",
          "ask": "玩家開的價或提出的條件是什麼？",
          "type": "fill",
          "max": 30,
          "context": [
            "最近劇情"
          ],
          "default": ""
        },
        {
          "id": "mood",
          "ask": "老周對這次殺價的態度是什麼？",
          "type": "single",
          "options": {
            "yes": "願意讓價",
            "little": "只肯讓一點",
            "no": "不讓"
          },
          "context": [
            "老周性格",
            "最近劇情",
            "目前狀態",
            "讓價標準"
          ],
          "reason": true,
          "default": "little"
        }
      ]
    },
    {
      "id": "settle",
      "type": "program",
      "when": "@{route.kind == 'haggle'}",
      "steps": [
        {
          "switch": "@{haggle.mood}",
          "cases": {
            "yes": [
              {
                "roll": "手氣",
                "dice": "1d6 + @{mvu.老周.好感 >= const.熟客門檻 ? 1 : 0}"
              },
              {
                "table": "讓價",
                "from": "讓價表",
                "key": "@{手氣}"
              },
              {
                "change": "mvu.老周.好感",
                "add": 2,
                "clamp": [
                  0,
                  100
                ]
              },
              {
                "event": "老周嘆口氣，算主角便宜 @{讓價} 枚銅板",
                "tone": "good",
                "need": "end"
              }
            ],
            "little": [
              {
                "event": "老周只肯抹掉零頭",
                "tone": "mixed",
                "need": "end"
              }
            ],
            "no": [
              {
                "change": "mvu.老周.好感",
                "add": -3,
                "clamp": [
                  0,
                  100
                ]
              },
              {
                "event": "老周搖頭，說這已經是最低價",
                "tone": "bad"
              },
              {
                "event": "主角可以考慮去別家看看",
                "need": "may"
              }
            ]
          }
        }
      ]
    }
  ],
  "frontstage": {
    "normal": [
      "召回世界書",
      "目前狀態"
    ],
    "fallback": [
      "召回世界書",
      "目前狀態"
    ]
  }
}

const COMPLEX = {
  "format": "dsh-prejudge",
  "version": 1,
  "const": {
    "信任門檻": 60,
    "收穫表": {
      "1-2": 1,
      "3-5": 2,
      "6+": 3
    },
    "反擊表": {
      "great": "0",
      "good": "1",
      "mixed": "1d2",
      "bad": "1d3",
      "terrible": "2d2"
    }
  },
  "materials": {
    "最近劇情": {
      "from": "story",
      "turns": 2,
      "max": 1500
    },
    "阿青性格": {
      "from": "worldbook",
      "titles": [
        "[裁定]阿青·性格"
      ]
    },
    "地點資料": {
      "from": "worldbook",
      "match": "@{prep.placeIds}",
      "priority": -1
    },
    "已知地點": {
      "from": "mvu",
      "paths": [
        "mvu.已知地點.$*"
      ],
      "label": "已經知道的地點"
    },
    "背包": {
      "from": "mvu",
      "paths": [
        "mvu.背包"
      ]
    },
    "人物設定": {
      "from": "card",
      "fields": [
        "description",
        "personality"
      ]
    },
    "信任標準": {
      "from": "note",
      "text": "阿青目前的信任是 @{mvu.阿青.信任}，門檻 @{const.信任門檻}。\n@if(mvu.阿青.信任 >= const.信任門檻)\n她會比較願意接話。\n@else\n她回應通常很簡短。\n@end\n@[材料:阿青性格]"
    },
    "前置": {
      "from": "stage",
      "stage": "prep",
      "pick": [
        "inCombat",
        "weaponCount"
      ]
    },
    "召回世界書": {
      "from": "recalled"
    },
    "描寫資料": {
      "from": "note",
      "text": "時間 @{mvu.時間}，地點 @{mvu.地點}，阿青穿著 @{mvu.阿青.衣著}，心情 @{mvu.阿青.心情}。"
    },
    "完整狀態": {
      "from": "mvu",
      "paths": [
        "mvu"
      ]
    }
  },
  "stages": [
    {
      "id": "route",
      "type": "fuzzy",
      "judgments": [
        {
          "id": "action",
          "ask": "玩家這輪主要在做什麼？",
          "type": "single",
          "options": {
            "gather": "採集藥草",
            "explore": "往森林深處探索",
            "fight": "和史萊姆戰鬥",
            "talk": "和阿青聊天",
            "rest": "休息",
            "other": "其他"
          },
          "context": [
            "最近劇情"
          ],
          "reason": true,
          "default": "other"
        },
        {
          "id": "tools",
          "ask": "玩家這輪用到了背包裡的哪些東西？",
          "type": "multi",
          "options": {
            "key": "@{mvu.背包.$*}",
            "value": "@{mvu.背包.$*}（@{mvu.背包.$*.類型}）"
          },
          "min": 0,
          "max": 2,
          "when": "@{len(keys(mvu.背包)) > 0}",
          "context": [
            "最近劇情",
            "背包"
          ],
          "default": []
        }
      ]
    },
    {
      "id": "prep",
      "type": "program",
      "steps": [
        {
          "flag": "inCombat",
          "value": "@{route.action == 'fight'}"
        },
        {
          "collect": "weapons",
          "from": "@{mvu.背包[*]}",
          "as": "w",
          "where": "@{w.類型 == '武器' and (w.耐久 ?? 0) > 0}",
          "max": 20
        },
        {
          "let": "weaponCount",
          "value": "@{len(weapons)}"
        },
        {
          "let": "placeIds",
          "value": "@{keys(mvu.已知地點)}"
        }
      ]
    },
    {
      "id": "scan",
      "type": "fuzzy",
      "when": "@{route.action == 'explore'}",
      "judgments": [
        {
          "id": "newPlaces",
          "ask": "正文裡出現了哪些「已知地點」以外的新地點？",
          "type": "list",
          "fields": {
            "名稱": {
              "type": "fill",
              "max": 10
            },
            "描述": {
              "type": "fill",
              "max": 30
            },
            "危險度": {
              "type": "single",
              "options": {
                "safe": "安全",
                "risky": "有點危險",
                "deadly": "很危險"
              }
            }
          },
          "max": 2,
          "context": [
            "最近劇情",
            "已知地點",
            "地點資料"
          ],
          "default": []
        },
        {
          "id": "mood",
          "ask": "阿青此刻心裡的一句話是什麼？",
          "type": "fill",
          "max": 30,
          "context": [
            "最近劇情",
            "阿青性格"
          ],
          "default": ""
        }
      ]
    },
    {
      "id": "assess",
      "type": "fuzzy",
      "judgments": [
        {
          "id": "worth",
          "each": {
            "from": "@{scan.newPlaces}",
            "as": "p",
            "key": "@{p.名稱}"
          },
          "when": "@{p.危險度 != 'safe'}",
          "ask": "「@{p.名稱}」（@{p.描述}）值得現在深入嗎？",
          "type": "single",
          "options": {
            "yes": "值得",
            "no": "先不要"
          },
          "context": [
            "最近劇情",
            "前置"
          ],
          "default": "no"
        },
        {
          "id": "talkReact",
          "when": "@{route.action == 'talk'}",
          "ask": "阿青會怎麼回應主角的話？",
          "type": "single",
          "options": {
            "warm": "比平常熱絡",
            "neutral": "普通地回應",
            "cold": "冷淡帶過"
          },
          "context": [
            "最近劇情",
            "信任標準"
          ],
          "reason": 40,
          "default": "neutral"
        }
      ]
    },
    {
      "id": "settle",
      "type": "program",
      "steps": [
        {
          "switch": "@{route.action}",
          "label": "依行動結算",
          "cases": {
            "gather": [
              {
                "roll": "g",
                "dice": "1d6"
              },
              {
                "table": "amount",
                "from": "收穫表",
                "key": "@{g}"
              },
              {
                "if": "@{has(keys(mvu.背包), '藥草')}",
                "then": [
                  {
                    "change": "mvu.背包.藥草.數量",
                    "add": "@{amount}"
                  }
                ],
                "else": [
                  {
                    "change": "mvu.背包",
                    "put": "藥草",
                    "value": {
                      "類型": "材料",
                      "數量": "@{amount}"
                    }
                  }
                ]
              },
              {
                "event": "主角在 @{mvu.地點} 採到 @{amount} 株藥草",
                "tone": "@{amount >= 3 ? 'great' : 'good'}"
              }
            ],
            "fight": [
              {
                "change": "mvu.敵人",
                "put": "史萊姆",
                "value": {
                  "體力": 6
                }
              },
              {
                "let": "round",
                "value": 0
              },
              {
                "while": "@{mvu.敵人.史萊姆.體力 > 0}",
                "max": 6,
                "do": [
                  {
                    "let": "round",
                    "value": "@{round + 1}"
                  },
                  {
                    "roll": "hit",
                    "dice": "1d20 + @{mvu.主角.攻擊}"
                  },
                  {
                    "if": "@{hit >= 10}",
                    "then": [
                      {
                        "roll": "dmg",
                        "dice": "1d4 + 1"
                      },
                      {
                        "change": "mvu.敵人.史萊姆.體力",
                        "add": "@{-dmg}",
                        "clamp": [
                          0,
                          99
                        ]
                      },
                      {
                        "event": "主角揮刀砍中史萊姆，造成 @{dmg} 點傷害",
                        "tone": "good",
                        "group": "第 @{round} 回合"
                      }
                    ],
                    "else": [
                      {
                        "event": "史萊姆閃開了主角的攻擊",
                        "tone": "bad",
                        "group": "第 @{round} 回合"
                      }
                    ]
                  },
                  {
                    "if": "@{mvu.敵人.史萊姆.體力 <= 0}",
                    "then": [
                      {
                        "break": true
                      }
                    ]
                  },
                  {
                    "table": "counterDice",
                    "from": "反擊表",
                    "key": "@{hit >= 15 ? 'good' : 'bad'}",
                    "default": "1"
                  },
                  {
                    "roll": "counter",
                    "dice": "@{counterDice}",
                    "secret": true
                  },
                  {
                    "change": "mvu.主角.體力",
                    "add": "@{-counter}"
                  },
                  {
                    "event": "史萊姆撞了主角一下",
                    "need": "may",
                    "group": "第 @{round} 回合"
                  }
                ]
              },
              {
                "if": "@{mvu.敵人.史萊姆.體力 <= 0}",
                "then": [
                  {
                    "change": "mvu.敵人.史萊姆",
                    "remove": true
                  },
                  {
                    "event": "史萊姆化成一灘水，消失了",
                    "tone": "good",
                    "need": "end"
                  }
                ],
                "else": [
                  {
                    "event": "史萊姆鑽進草叢逃走了",
                    "tone": "mixed"
                  }
                ]
              }
            ],
            "explore": [
              {
                "for": "@{scan.newPlaces}",
                "as": "p",
                "index": "i",
                "do": [
                  {
                    "if": "@{p.危險度 == 'deadly'}",
                    "then": [
                      {
                        "event": "阿青攔住主角，不讓靠近 @{p.名稱}",
                        "need": "must"
                      },
                      {
                        "continue": true
                      }
                    ]
                  },
                  {
                    "change": "mvu.已知地點",
                    "put": "@{p.名稱}",
                    "value": {
                      "危險度": "@{p.危險度}"
                    }
                  },
                  {
                    "event": "第 @{i} 個發現：@{p.名稱}（@{p.描述}）",
                    "need": "may"
                  },
                  {
                    "if": "@{assess.worth[p.名稱] == 'yes'}",
                    "then": [
                      {
                        "change": "mvu.地點",
                        "set": "@{p.名稱}"
                      },
                      {
                        "event": "兩人決定深入 @{p.名稱}",
                        "need": "end"
                      }
                    ]
                  }
                ]
              },
              {
                "if": "@{len(scan.newPlaces) == 0}",
                "then": [
                  {
                    "event": "繞了一圈，沒有發現新地方",
                    "tone": "mixed"
                  }
                ]
              }
            ],
            "talk": [
              {
                "switch": "@{assess.talkReact}",
                "cases": {
                  "warm": [
                    {
                      "change": "mvu.阿青.信任",
                      "add": 3
                    },
                    {
                      "change": "mvu.阿青.心情",
                      "set": "愉快"
                    },
                    {
                      "event": "阿青難得多說了幾句",
                      "tone": "good"
                    }
                  ],
                  "cold": [
                    {
                      "change": "mvu.阿青.信任",
                      "add": -1
                    },
                    {
                      "event": "阿青只淡淡回了一句，沒有接話",
                      "tone": "bad"
                    }
                  ]
                },
                "default": [
                  {
                    "event": "阿青簡短回應，不太談自己的事",
                    "tone": "mixed"
                  }
                ]
              },
              {
                "event": "阿青突然離開隊伍",
                "need": "never"
              }
            ],
            "rest": [
              {
                "repeat": 2,
                "as": "i",
                "do": [
                  {
                    "change": "mvu.主角.體力",
                    "add": 5
                  }
                ]
              },
              {
                "event": "兩人在樹下休息了一會兒，體力恢復到 @{cur(mvu.主角.體力)}"
              }
            ]
          }
        },
        {
          "collect": "broken",
          "from": "@{mvu.背包[*]}",
          "as": "w",
          "where": "@{w.類型 == '武器' and (w.耐久 ?? 1) <= 0}"
        },
        {
          "for": "@{broken}",
          "as": "w",
          "do": [
            {
              "change": "@{pathOf(w)}",
              "remove": true
            },
            {
              "event": "@{keyOf(w)} 壞掉了，被丟掉",
              "need": "may"
            }
          ]
        },
        {
          "if": "@{cur(mvu.主角.體力) <= 0}",
          "then": [
            {
              "event": "主角累倒了",
              "need": "end"
            },
            {
              "stop": "主角體力耗盡"
            }
          ]
        }
      ]
    }
  ],
  "polish": {
    "context": [
      "阿青性格",
      "最近劇情"
    ],
    "guide": "多描寫森林的聲音和氣味。",
    "max": 300
  },
  "frontstage": {
    "normal": [
      "描寫資料",
      "召回世界書"
    ],
    "fallback": [
      "召回世界書",
      "完整狀態"
    ]
  },
  "volumes": {
    "breakWhen": "@{mvu.地點 != mvuStart.地點}"
  }
}

const STARTERS = { blank: BLANK, simple: SIMPLE, complex: COMPLEX }

/** 起點的聲明（深拷貝）；不認得的 id 回傳 null。 */
export function starterDeclaration(id) {
  return Object.prototype.hasOwnProperty.call(STARTERS, id) ? structuredClone(STARTERS[id]) : null
}

/** 起點的原文：排好縮排的 JSON。 */
export function starterText(id) {
  const declaration = starterDeclaration(id)
  return declaration ? JSON.stringify(declaration, null, 2) : null
}
