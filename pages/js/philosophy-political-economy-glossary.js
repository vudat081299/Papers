/* philosophy-political-economy-glossary.js — thuật ngữ của trang philosophy-political-economy, mỗi mục đủ hai bản en và vi. Trang chỉ nhận bản của ngôn ngữ đang chọn (Kit.lang).
   Khuôn một mục: { en: { en, short, more?, link?, aliases? }, vi: { en, vi, short, more?, link?, aliases? } } — trường như README của kit, mục Glossary.
   Bản en không có trường vi. aliases của bản nào thì viết bằng chữ của bản ấy. */
window.GLOSSARY = (function (all) {
  var out = {}, lang = Kit.lang === 'vi' ? 'vi' : 'en';
  Object.keys(all).forEach(function (k) { if (all[k][lang]) out[k] = all[k][lang]; });
  return out;
})({
  "capitalism": {
    "en": {
      "en": "Capitalism",
      "short": "An economy in which private owners hire wage workers and produce in order to make a profit.",
      "more": "Markets are much older than capitalism. What is new is that wage labour and production for profit become the main form."
    },
    "vi": {
      "en": "Capitalism",
      "vi": "Chủ nghĩa tư bản",
      "short": "Nền kinh tế trong đó tư nhân sở hữu, thuê người lao động và sản xuất để kiếm lợi nhuận.",
      "more": "Thị trường có từ rất lâu trước chủ nghĩa tư bản. Điều mới là lao động làm thuê và sản xuất vì lợi nhuận trở thành hình thức chủ yếu."
    }
  },
  "liberalism": {
    "en": {
      "en": "Liberalism",
      "short": "The view that individual rights come first and that government must be limited.",
      "more": "In the United States “liberal” often means centre-left. On this page it has the older, wider meaning."
    },
    "vi": {
      "en": "Liberalism",
      "vi": "Chủ nghĩa tự do",
      "short": "Quan điểm cho rằng quyền của cá nhân có trước và chính quyền phải bị giới hạn.",
      "more": "Ở Mỹ, từ “liberal” thường chỉ phe trung tả. Trong trang này, từ này mang nghĩa cũ và rộng hơn."
    }
  },
  "marxism-leninism": {
    "en": {
      "en": "Marxism–Leninism",
      "short": "The doctrine built from Marx, Engels and Lenin and made official in the USSR under Stalin. It is also the official teaching in Vietnam."
    },
    "vi": {
      "en": "Marxism–Leninism",
      "vi": "Chủ nghĩa Mác – Lênin",
      "short": "Học thuyết xây dựng từ Marx, Engels và Lênin, trở thành học thuyết chính thức ở Liên Xô dưới thời Stalin. Đây cũng là học thuyết chính thức ở Việt Nam."
    }
  },
  "socialism": {
    "en": {
      "en": "Socialism",
      "short": "Social ownership of the main means of production. In Marxist textbooks it is the first phase after capitalism."
    },
    "vi": {
      "en": "Socialism",
      "vi": "Chủ nghĩa xã hội",
      "short": "Chế độ sở hữu xã hội đối với các tư liệu sản xuất chủ yếu. Trong giáo trình mác-xít, đây là giai đoạn đầu sau chủ nghĩa tư bản."
    }
  },
  "vanguard-party": {
    "en": {
      "en": "Vanguard party",
      "short": "A disciplined party that claims to lead the working class because it sees the interests of the whole class."
    },
    "vi": {
      "en": "Vanguard party",
      "vi": "Đảng tiên phong",
      "short": "Đảng có kỷ luật chặt chẽ, nhận vai trò lãnh đạo giai cấp công nhân vì nhìn thấy lợi ích của cả giai cấp."
    }
  },
  "imperialism": {
    "en": {
      "en": "Imperialism",
      "short": "Rule by one country over other peoples. For Lenin, the stage of capitalism in which monopolies dominate."
    },
    "vi": {
      "en": "Imperialism",
      "vi": "Chủ nghĩa đế quốc",
      "short": "Sự thống trị của một nước đối với các dân tộc khác. Với Lênin, đó là giai đoạn chủ nghĩa tư bản do độc quyền chi phối."
    }
  },
  "finance-capital": {
    "en": {
      "en": "Finance capital",
      "short": "Bank capital and industrial capital merged in the hands of a few large groups."
    },
    "vi": {
      "en": "Finance capital",
      "vi": "Tư bản tài chính",
      "short": "Tư bản ngân hàng và tư bản công nghiệp hợp lại trong tay một số ít tập đoàn lớn."
    }
  },
  "dictatorship-of-the-proletariat": {
    "en": {
      "en": "Dictatorship of the proletariat",
      "short": "Rule by the working class during the passage from capitalism to communism.",
      "more": "In Marx it names the class that holds power. Under Lenin and Stalin it came to mean rule by one party."
    },
    "vi": {
      "en": "Dictatorship of the proletariat",
      "vi": "Chuyên chính vô sản",
      "short": "Sự thống trị của giai cấp công nhân trong thời kỳ quá độ từ chủ nghĩa tư bản lên chủ nghĩa cộng sản.",
      "more": "Ở Marx, cụm từ này chỉ giai cấp nắm quyền. Dưới thời Lênin và Stalin, nó trở thành sự cầm quyền của một đảng."
    }
  },
  "ho-chi-minh-thought": {
    "en": {
      "en": "Ho Chi Minh Thought",
      "short": "The Party’s name for Hồ Chí Minh’s views on revolution, nation and ethics. Since 1991 it has been the Party’s foundation together with Marxism–Leninism."
    },
    "vi": {
      "en": "Ho Chi Minh Thought",
      "vi": "Tư tưởng Hồ Chí Minh",
      "short": "Tên Đảng dùng để gọi hệ thống quan điểm của Hồ Chí Minh về cách mạng, dân tộc và đạo đức. Từ năm 1991, đây là nền tảng tư tưởng của Đảng, cùng với chủ nghĩa Mác – Lênin."
    }
  },
  "doi-moi": {
    "en": {
      "en": "Đổi Mới",
      "short": "“Renovation”: Vietnam’s reform from central planning towards markets, launched in December 1986."
    },
    "vi": {
      "en": "Đổi Mới",
      "vi": "Đổi Mới",
      "short": "Công cuộc cải cách của Việt Nam, chuyển từ kế hoạch hoá tập trung sang thị trường, khởi xướng tháng 12 năm 1986."
    }
  },
  "socialist-oriented-market-economy": {
    "en": {
      "en": "Socialist-oriented market economy",
      "short": "Vietnam’s official economic model: market laws, a law-based socialist state and the leadership of the Party."
    },
    "vi": {
      "en": "Socialist-oriented market economy",
      "vi": "Kinh tế thị trường định hướng xã hội chủ nghĩa",
      "short": "Mô hình kinh tế chính thức của Việt Nam: vận hành theo quy luật thị trường, có Nhà nước pháp quyền xã hội chủ nghĩa quản lý và Đảng lãnh đạo."
    }
  },
  "social-democracy": {
    "en": {
      "en": "Social democracy",
      "short": "A movement that changes capitalism through elections, unions and a welfare state instead of revolution."
    },
    "vi": {
      "en": "Social democracy",
      "vi": "Dân chủ xã hội",
      "short": "Phong trào thay đổi chủ nghĩa tư bản bằng bầu cử, công đoàn và nhà nước phúc lợi, thay vì bằng cách mạng."
    }
  },
  "keynesianism": {
    "en": {
      "en": "Keynesianism",
      "short": "The view that the state should use its spending and interest rates to keep total demand high enough for jobs."
    },
    "vi": {
      "en": "Keynesianism",
      "vi": "Chủ nghĩa Keynes",
      "short": "Quan điểm cho rằng nhà nước nên dùng chi tiêu và lãi suất để giữ tổng cầu đủ cao, nhờ đó có đủ việc làm."
    }
  },
  "neoliberalism": {
    "en": {
      "en": "Neoliberalism",
      "short": "A programme of private ownership, open trade and lighter regulation. The word is mostly used by its critics."
    },
    "vi": {
      "en": "Neoliberalism",
      "vi": "Chủ nghĩa tân tự do",
      "short": "Chương trình đề cao sở hữu tư nhân, mở cửa thương mại và giảm quy định. Từ này chủ yếu do người phê phán dùng."
    }
  },
  "conservatism": {
    "en": {
      "en": "Conservatism",
      "short": "Trust in institutions that time has tested, and a preference for slow change."
    },
    "vi": {
      "en": "Conservatism",
      "vi": "Chủ nghĩa bảo thủ",
      "short": "Niềm tin vào những thể chế đã được thời gian thử thách, và sự ưa chuộng thay đổi chậm."
    }
  },
  "anarchism": {
    "en": {
      "en": "Anarchism",
      "short": "The view that people can keep order by free agreement, without rulers or a state."
    },
    "vi": {
      "en": "Anarchism",
      "vi": "Chủ nghĩa vô chính phủ",
      "short": "Quan điểm cho rằng con người có thể giữ trật tự bằng thoả thuận tự do, không cần người cai trị hay nhà nước."
    }
  },
  "fascism": {
    "en": {
      "en": "Fascism",
      "short": "Dictatorship in the name of nation or race, hostile to both liberalism and Marxism."
    },
    "vi": {
      "en": "Fascism",
      "vi": "Chủ nghĩa phát xít",
      "short": "Chế độ độc tài nhân danh dân tộc hoặc chủng tộc, thù địch với cả chủ nghĩa tự do lẫn chủ nghĩa Mác."
    }
  },
  "worldview": {
    "en": {
      "en": "Worldview",
      "short": "A person’s or group’s whole picture of the world and of their place in it. It guides what they do.",
      "more": "Textbooks name three historical forms: mythological, religious, philosophical."
    },
    "vi": {
      "en": "Worldview",
      "vi": "Thế giới quan",
      "short": "Bức tranh toàn thể của một người hay một nhóm về thế giới và về chỗ đứng của mình trong đó. Nó định hướng việc họ làm.",
      "more": "Giáo trình nêu ba hình thức trong lịch sử: huyền thoại, tôn giáo, triết học."
    }
  },
  "basic-question-of-philosophy": {
    "en": {
      "en": "Basic question of philosophy",
      "short": "How is thinking related to being? It has two sides: which comes first, and can we know the world?"
    },
    "vi": {
      "en": "Basic question of philosophy",
      "vi": "Vấn đề cơ bản của triết học",
      "short": "Tư duy và tồn tại quan hệ với nhau ra sao? Có hai mặt: cái nào có trước, và con người có nhận thức được thế giới không?"
    }
  },
  "materialism": {
    "en": {
      "en": "Materialism",
      "short": "The view that matter comes first and the mind depends on it. It has nothing to do with loving money."
    },
    "vi": {
      "en": "Materialism",
      "vi": "Chủ nghĩa duy vật",
      "short": "Quan điểm cho rằng vật chất có trước, tinh thần phụ thuộc vào nó. Không liên quan tới chuyện ham tiền."
    }
  },
  "idealism": {
    "en": {
      "en": "Idealism",
      "short": "The view that mind, spirit or ideas come first and the world depends on them.",
      "more": "Objective idealism puts first a spirit outside us; subjective idealism puts first my own sensations."
    },
    "vi": {
      "en": "Idealism",
      "vi": "Chủ nghĩa duy tâm",
      "short": "Quan điểm cho rằng tinh thần, ý niệm có trước, thế giới phụ thuộc vào chúng.",
      "more": "Duy tâm khách quan đặt lên trước một tinh thần ở ngoài ta; duy tâm chủ quan đặt lên trước cảm giác của chính tôi."
    }
  },
  "dialectics": {
    "en": {
      "en": "Dialectics",
      "short": "A way of looking at things as connected, changing, and driven by tensions inside them."
    },
    "vi": {
      "en": "Dialectics",
      "vi": "Phép biện chứng",
      "short": "Cách nhìn sự vật trong liên hệ, trong biến đổi, và thấy sự giằng co bên trong là động lực."
    }
  },
  "metaphysical-method": {
    "en": {
      "en": "Metaphysical method",
      "short": "In Marxist usage: looking at things as separate and fixed, like a photograph.",
      "more": "Elsewhere in philosophy, metaphysics is the study of what exists in the most general sense."
    },
    "vi": {
      "en": "Metaphysical method",
      "vi": "Phương pháp siêu hình",
      "short": "Theo cách dùng của người mác-xít: nhìn sự vật tách rời và đứng yên, như một tấm ảnh.",
      "more": "Ở nơi khác trong triết học, siêu hình học là ngành nghiên cứu những gì tồn tại ở mức khái quát nhất."
    }
  },
  "dialectical-materialism": {
    "en": {
      "en": "Dialectical materialism",
      "short": "Materialism joined to dialectics: a real world that comes before the mind and is always changing.",
      "more": "The name comes from Dietzgen (1887) and Plekhanov, not from Marx."
    },
    "vi": {
      "en": "Dialectical materialism",
      "vi": "Chủ nghĩa duy vật biện chứng",
      "short": "Chủ nghĩa duy vật kết hợp với phép biện chứng: thế giới có thật, có trước ý thức, và luôn biến đổi.",
      "more": "Tên gọi do Dietzgen (1887) và Plekhanov đưa ra, không phải Marx."
    }
  },
  "historical-materialism": {
    "en": {
      "en": "Historical materialism",
      "short": "Explaining society and history by starting from how people produce their living."
    },
    "vi": {
      "en": "Historical materialism",
      "vi": "Chủ nghĩa duy vật lịch sử",
      "short": "Giải thích xã hội và lịch sử bắt đầu từ cách con người sản xuất ra đời sống của mình."
    }
  },
  "matter": {
    "en": {
      "en": "Matter",
      "short": "Everything that is real outside the mind, whether or not anyone knows it. We learn of it through our senses.",
      "more": "This follows Lenin’s definition of 1909. It is a general category, not a substance, and not money or possessions."
    },
    "vi": {
      "en": "Matter",
      "vi": "Vật chất",
      "short": "Tất cả những gì có thật ở bên ngoài ý thức, dù có ai biết hay không. Ta biết đến nó qua cảm giác.",
      "more": "Theo định nghĩa của Lênin năm 1909. Đây là một phạm trù khái quát, không phải một thứ chất liệu, cũng không phải tiền bạc, của cải."
    }
  },
  "consciousness": {
    "en": {
      "en": "Consciousness",
      "short": "The active reflection of the objective world in the human brain.",
      "more": "Active: it selects, connects and imagines, so it is not a mirror."
    },
    "vi": {
      "en": "Consciousness",
      "vi": "Ý thức",
      "short": "Sự phản ánh năng động thế giới khách quan vào bộ não con người.",
      "more": "Năng động: nó chọn lọc, kết nối, hình dung, nên không phải tấm gương."
    }
  },
  "objective-reality": {
    "en": {
      "en": "Objective reality",
      "short": "What is there whether or not anyone knows it, likes it or believes in it."
    },
    "vi": {
      "en": "Objective reality",
      "vi": "Thực tại khách quan",
      "short": "Cái vẫn ở đó dù có ai biết, thích hay tin vào nó hay không."
    }
  },
  "motion": {
    "en": {
      "en": "Motion",
      "short": "Change of every kind, from a falling stone to a changing society. For Engels, it is the way matter exists."
    },
    "vi": {
      "en": "Motion",
      "vi": "Vận động",
      "short": "Mọi kiểu biến đổi, từ hòn đá rơi tới xã hội thay đổi. Với Engels, đó là phương thức tồn tại của vật chất."
    }
  },
  "universal-connection": {
    "en": {
      "en": "Universal connection",
      "short": "The principle that things depend on one another and affect one another."
    },
    "vi": {
      "en": "Universal connection",
      "vi": "Mối liên hệ phổ biến",
      "short": "Nguyên lý cho rằng mọi sự vật phụ thuộc và tác động lẫn nhau."
    }
  },
  "quality": {
    "en": {
      "en": "Quality",
      "short": "What makes a thing this kind of thing and not another. It is not a grade (good or bad), and not a substance.",
      "more": "Ice, water and steam: one substance, three qualities."
    },
    "vi": {
      "en": "Quality",
      "vi": "Chất",
      "short": "Cái làm cho sự vật là loại này chứ không phải loại khác. Không phải chất lượng tốt hay xấu, cũng không phải một hoá chất.",
      "more": "Nước đá, nước lỏng, hơi nước: một chất hoá học, ba “chất” theo nghĩa triết học."
    }
  },
  "quantity": {
    "en": {
      "en": "Quantity",
      "short": "The measurable side of a thing: how much, how many, how fast."
    },
    "vi": {
      "en": "Quantity",
      "vi": "Lượng",
      "short": "Mặt đo đếm được của sự vật: bao nhiêu, mấy cái, nhanh chậm ra sao."
    }
  },
  "measure": {
    "en": {
      "en": "Measure",
      "short": "The range in which quantity can change while the quality stays the same.",
      "more": "Liquid water at normal pressure: from 0 to 100 °C."
    },
    "vi": {
      "en": "Measure",
      "vi": "Độ",
      "short": "Khoảng mà lượng thay đổi nhưng chất còn nguyên.",
      "more": "Nước lỏng ở áp suất bình thường: từ 0 đến 100 °C."
    }
  },
  "node": {
    "en": {
      "en": "Node",
      "short": "The point at which a further change in quantity brings a new quality."
    },
    "vi": {
      "en": "Node",
      "vi": "Điểm nút",
      "short": "Điểm mà tại đó lượng đổi thêm nữa thì chất đổi theo."
    }
  },
  "leap": {
    "en": {
      "en": "Leap",
      "short": "The passage from an old quality to a new one. It can be quick or slow."
    },
    "vi": {
      "en": "Leap",
      "vi": "Bước nhảy",
      "short": "Sự chuyển từ chất cũ sang chất mới. Có thể nhanh, có thể chậm."
    }
  },
  "contradiction": {
    "en": {
      "en": "Contradiction",
      "short": "Two sides of a thing that need each other and push against each other. Not a mistake in logic."
    },
    "vi": {
      "en": "Contradiction",
      "vi": "Mâu thuẫn",
      "short": "Hai mặt của một sự vật vừa cần nhau vừa đẩy nhau. Không phải lỗi lập luận."
    }
  },
  "unity-and-struggle-of-opposites": {
    "en": {
      "en": "Unity and struggle of opposites",
      "short": "The law that the tension between two sides of a thing drives its change."
    },
    "vi": {
      "en": "Unity and struggle of opposites",
      "vi": "Thống nhất và đấu tranh của các mặt đối lập",
      "short": "Quy luật cho rằng sự giằng co giữa hai mặt của sự vật là động lực làm nó biến đổi."
    }
  },
  "negation-of-the-negation": {
    "en": {
      "en": "Negation of the negation",
      "short": "Two replacements in a row that come back to the start at a higher level, like a turn of a spiral."
    },
    "vi": {
      "en": "Negation of the negation",
      "vi": "Phủ định của phủ định",
      "short": "Hai lần thay thế nối nhau, đưa sự vật về lại chỗ đầu ở mức cao hơn, như một vòng xoắn ốc."
    }
  },
  "practice": {
    "en": {
      "en": "Practice",
      "short": "Purposeful material activity by which people change nature and society."
    },
    "vi": {
      "en": "Practice",
      "vi": "Thực tiễn",
      "short": "Hoạt động vật chất có mục đích, qua đó con người cải biến tự nhiên và xã hội."
    }
  },
  "productive-forces": {
    "en": {
      "en": "Productive forces",
      "short": "People with their skills, plus the tools and materials they use to produce."
    },
    "vi": {
      "en": "Productive forces",
      "vi": "Lực lượng sản xuất",
      "short": "Con người cùng tay nghề, cộng với công cụ và nguyên liệu họ dùng để sản xuất."
    }
  },
  "relations-of-production": {
    "en": {
      "en": "Relations of production",
      "short": "How people stand to one another in production: who owns, who directs, how the result is shared."
    },
    "vi": {
      "en": "Relations of production",
      "vi": "Quan hệ sản xuất",
      "short": "Quan hệ giữa người với người trong sản xuất: ai sở hữu, ai điều hành, kết quả chia ra sao."
    }
  },
  "mode-of-production": {
    "en": {
      "en": "Mode of production",
      "short": "A way of producing: productive forces and relations of production taken together."
    },
    "vi": {
      "en": "Mode of production",
      "vi": "Phương thức sản xuất",
      "short": "Một cách sản xuất: lực lượng sản xuất và quan hệ sản xuất gộp lại."
    }
  },
  "means-of-production": {
    "en": {
      "en": "Means of production",
      "short": "What people work with and on: tools, machines, buildings, land, materials."
    },
    "vi": {
      "en": "Means of production",
      "vi": "Tư liệu sản xuất",
      "short": "Những thứ con người dùng để sản xuất: công cụ, máy móc, nhà xưởng, ruộng đất, nguyên liệu."
    }
  },
  "base": {
    "en": {
      "en": "Base",
      "short": "The relations of production of a society taken as a whole. Not roads and power lines."
    },
    "vi": {
      "en": "Base",
      "vi": "Cơ sở hạ tầng",
      "short": "Toàn bộ quan hệ sản xuất của một xã hội. Không phải đường sá, điện nước."
    }
  },
  "superstructure": {
    "en": {
      "en": "Superstructure",
      "short": "The state, law, and ideas that rise on the economic base and act back on it."
    },
    "vi": {
      "en": "Superstructure",
      "vi": "Kiến trúc thượng tầng",
      "short": "Nhà nước, luật pháp và tư tưởng mọc lên trên cơ sở kinh tế và tác động trở lại nó."
    }
  },
  "socio-economic-formation": {
    "en": {
      "en": "Socio-economic formation",
      "short": "A type of society at one stage of history, with its own base and superstructure."
    },
    "vi": {
      "en": "Socio-economic formation",
      "vi": "Hình thái kinh tế – xã hội",
      "short": "Một kiểu xã hội ở một giai đoạn lịch sử, có cơ sở hạ tầng và kiến trúc thượng tầng riêng."
    }
  },
  "social-being": {
    "en": {
      "en": "Social being",
      "short": "The material side of the life of a society: above all production, also environment and population."
    },
    "vi": {
      "en": "Social being",
      "vi": "Tồn tại xã hội",
      "short": "Mặt vật chất của đời sống xã hội: trước hết là sản xuất, cùng với môi trường và dân số."
    }
  },
  "social-consciousness": {
    "en": {
      "en": "Social consciousness",
      "short": "The shared ideas, feelings and theories of a society."
    },
    "vi": {
      "en": "Social consciousness",
      "vi": "Ý thức xã hội",
      "short": "Những tư tưởng, tình cảm, lý luận chung của một xã hội."
    }
  },
  "class": {
    "en": {
      "en": "Class",
      "short": "A large group defined by its place in production: what it owns, what role it plays, what share it gets."
    },
    "vi": {
      "en": "Class",
      "vi": "Giai cấp",
      "short": "Một tập đoàn người lớn xác định bởi chỗ đứng trong sản xuất: sở hữu gì, giữ vai trò nào, hưởng phần nào."
    }
  },
  "class-struggle": {
    "en": {
      "en": "Class struggle",
      "short": "Conflict between classes with opposed interests, from wage bargaining to revolution."
    },
    "vi": {
      "en": "Class struggle",
      "vi": "Đấu tranh giai cấp",
      "short": "Xung đột giữa các giai cấp có lợi ích đối lập, từ mặc cả tiền công tới cách mạng."
    }
  },
  "bourgeoisie": {
    "en": {
      "en": "Bourgeoisie",
      "short": "The class that owns the means of production and hires wage workers."
    },
    "vi": {
      "en": "Bourgeoisie",
      "vi": "Giai cấp tư sản",
      "short": "Giai cấp sở hữu tư liệu sản xuất và thuê người làm công."
    }
  },
  "state": {
    "en": {
      "en": "State",
      "short": "The government, courts, army and police of a country. In Marxism, an apparatus of power that serves the ruling class."
    },
    "vi": {
      "en": "State",
      "vi": "Nhà nước",
      "short": "Chính quyền, toà án, quân đội, công an của một nước. Trong chủ nghĩa Mác: bộ máy quyền lực phục vụ giai cấp thống trị."
    }
  },
  "private-property": {
    "en": {
      "en": "Private property",
      "short": "Ownership by persons or firms, protected by law.",
      "more": "Marx's target is private ownership of factories, land and other means of production, not of a toothbrush or a home to live in."
    },
    "vi": {
      "en": "Private property",
      "vi": "Sở hữu tư nhân",
      "short": "Quyền sở hữu của cá nhân hoặc doanh nghiệp, được pháp luật bảo vệ.",
      "more": "Điều Marx phê phán là sở hữu tư nhân về nhà máy, ruộng đất và các tư liệu sản xuất khác, không phải bàn chải hay căn nhà để ở."
    }
  },
  "enclosure": {
    "en": {
      "en": "Enclosure",
      "short": "Turning shared fields and commons in England into fenced private farms.",
      "more": "Many villagers lost their right to graze animals or gather wood and had to look for wages."
    },
    "vi": {
      "en": "Enclosure",
      "vi": "Rào đất",
      "short": "Việc biến ruộng chung, bãi chung ở nước Anh thành trang trại tư có hàng rào.",
      "more": "Nhiều dân làng mất quyền chăn thả, kiếm củi và phải đi tìm việc làm thuê."
    }
  },
  "commodity": {
    "en": {
      "en": "Commodity",
      "short": "A useful product of labour made for exchange, not for the maker’s own use."
    },
    "vi": {
      "en": "Commodity",
      "vi": "Hàng hoá",
      "short": "Sản phẩm có ích của lao động, làm ra để trao đổi chứ không phải để tự dùng."
    }
  },
  "use-value": {
    "en": {
      "en": "Use value",
      "short": "What a thing is good for: a shirt keeps you warm."
    },
    "vi": {
      "en": "Use value",
      "vi": "Giá trị sử dụng",
      "short": "Công dụng của một vật: áo để mặc cho ấm."
    }
  },
  "exchange-value": {
    "en": {
      "en": "Exchange value",
      "short": "The ratio at which one commodity swaps for another, such as 1 shirt for 5 kg of rice.",
      "more": "For Marx it is only the outward form in which value shows itself."
    },
    "vi": {
      "en": "Exchange value",
      "vi": "Giá trị trao đổi",
      "short": "Tỷ lệ trao đổi giữa hàng hoá này với hàng hoá khác, ví dụ 1 áo lấy 5 kg gạo.",
      "more": "Với Marx, đó chỉ là hình thức biểu hiện ra ngoài của giá trị."
    }
  },
  "value": {
    "en": {
      "en": "Value",
      "short": "In Marx, the socially necessary labour embodied in a commodity. Prices swing around it.",
      "more": "Value of a product = constant capital + variable capital + surplus value. English: W = c + v + s. Vietnamese textbooks: G = c + v + m."
    },
    "vi": {
      "en": "Value",
      "vi": "Giá trị",
      "short": "Ở Marx, lao động xã hội cần thiết kết tinh trong hàng hoá. Giá cả lên xuống quanh nó.",
      "more": "Giá trị hàng hoá = tư bản bất biến + tư bản khả biến + giá trị thặng dư. Giáo trình Việt Nam viết G = c + v + m; sách tiếng Anh viết W = c + v + s."
    }
  },
  "labour-theory-of-value": {
    "en": {
      "en": "Labour theory of value",
      "short": "The theory that labour determines the value of goods that can be reproduced. Smith and Ricardo held versions of it before Marx.",
      "more": "Most economists today use other theories of price."
    },
    "vi": {
      "en": "Labour theory of value",
      "vi": "Học thuyết giá trị lao động",
      "short": "Học thuyết cho rằng lao động quyết định giá trị của những hàng hoá có thể làm ra thêm. Smith và Ricardo đã có những dạng của nó trước Marx.",
      "more": "Phần lớn nhà kinh tế ngày nay dùng lý thuyết giá cả khác."
    }
  },
  "concrete-labour": {
    "en": {
      "en": "Concrete labour",
      "short": "Labour of a particular kind, such as sewing or planting. It makes use values."
    },
    "vi": {
      "en": "Concrete labour",
      "vi": "Lao động cụ thể",
      "short": "Lao động có ích dưới một dạng nhất định, như may áo hay cấy lúa. Nó tạo ra giá trị sử dụng."
    }
  },
  "abstract-labour": {
    "en": {
      "en": "Abstract labour",
      "short": "Human effort in general, whatever the trade. It creates value."
    },
    "vi": {
      "en": "Abstract labour",
      "vi": "Lao động trừu tượng",
      "short": "Sự hao phí sức lực của con người nói chung, bất kể nghề gì. Nó tạo ra giá trị."
    }
  },
  "socially-necessary-labour-time": {
    "en": {
      "en": "Socially necessary labour time",
      "short": "The time needed to make something under normal conditions, with average skill and intensity.",
      "more": "A slow tailor does not make a more valuable shirt."
    },
    "vi": {
      "en": "Socially necessary labour time",
      "vi": "Thời gian lao động xã hội cần thiết",
      "short": "Thời gian cần để làm ra một hàng hoá trong điều kiện bình thường, với trình độ và cường độ trung bình.",
      "more": "Thợ may chậm không vì thế mà may ra chiếc áo có giá trị lớn hơn."
    }
  },
  "law-of-value": {
    "en": {
      "en": "Law of value",
      "short": "Commodities exchange in line with the socially necessary labour they contain; prices swing around that."
    },
    "vi": {
      "en": "Law of value",
      "vi": "Quy luật giá trị",
      "short": "Hàng hoá trao đổi dựa trên hao phí lao động xã hội cần thiết; giá cả lên xuống quanh mức ấy."
    }
  },
  "commodity-fetishism": {
    "en": {
      "en": "Commodity fetishism",
      "short": "Relations between people appear as relations between things, as if goods set their own prices."
    },
    "vi": {
      "en": "Commodity fetishism",
      "vi": "Sùng bái hàng hoá",
      "short": "Quan hệ giữa người với người hiện ra như quan hệ giữa vật với vật, cứ như hàng hoá tự định giá cho mình."
    }
  },
  "capital": {
    "en": {
      "en": "Capital",
      "short": "Value set in motion to come back as more value. In Marx it is a social relation, not simply money or machines."
    },
    "vi": {
      "en": "Capital",
      "vi": "Tư bản",
      "short": "Giá trị được đưa vào vận động để quay về thành giá trị lớn hơn. Ở Marx, đó là một quan hệ xã hội, không đơn thuần là tiền hay máy móc."
    }
  },
  "circulation": {
    "en": {
      "en": "Circulation",
      "short": "The sphere of buying and selling, where money and commodities change hands.",
      "more": "Not the same as circulating capital, which is capital used up within one round."
    },
    "vi": {
      "en": "Circulation",
      "vi": "Lưu thông",
      "short": "Lĩnh vực mua và bán, nơi tiền và hàng đổi chủ.",
      "more": "Đừng nhầm với tư bản lưu động, tức phần tư bản dùng hết trong một vòng."
    }
  },
  "general-formula-for-capital": {
    "en": {
      "en": "General formula for capital",
      "short": "M–C–M′: money buys commodities in order to become more money.",
      "more": "M is money, C is commodity, M′ is the larger sum at the end. Vietnamese textbooks write T–H–T′ (tiền, hàng)."
    },
    "vi": {
      "en": "General formula for capital",
      "vi": "Công thức chung của tư bản",
      "short": "T–H–T′: tiền mua hàng để biến thành nhiều tiền hơn.",
      "more": "T là tiền, H là hàng, T′ là số tiền lớn hơn ở cuối. Sách tiếng Anh viết M–C–M′ (money, commodity)."
    }
  },
  "labour-power": {
    "en": {
      "en": "Labour power",
      "short": "The ability to work, which a worker sells for a time. Labour is what happens when it is used."
    },
    "vi": {
      "en": "Labour power",
      "vi": "Sức lao động",
      "short": "Khả năng làm việc mà người lao động bán trong một thời gian. Lao động là khi khả năng ấy được đem ra dùng."
    }
  },
  "wage": {
    "en": {
      "en": "Wage",
      "short": "In Marx, the price of labour power, which looks like the price of labour."
    },
    "vi": {
      "en": "Wage",
      "vi": "Tiền công",
      "short": "Ở Marx, là giá cả của sức lao động, nhưng trông như giá cả của lao động."
    }
  },
  "constant-capital": {
    "en": {
      "en": "Constant capital",
      "short": "Capital spent on machines and materials. It only passes its value on to the product. Symbol c."
    },
    "vi": {
      "en": "Constant capital",
      "vi": "Tư bản bất biến",
      "short": "Phần tư bản mua máy móc, nguyên liệu. Nó chỉ chuyển giá trị sang sản phẩm. Ký hiệu c."
    }
  },
  "variable-capital": {
    "en": {
      "en": "Variable capital",
      "short": "Capital spent on labour power. It comes back larger. Symbol v."
    },
    "vi": {
      "en": "Variable capital",
      "vi": "Tư bản khả biến",
      "short": "Phần tư bản mua sức lao động. Nó quay về lớn hơn. Ký hiệu v."
    }
  },
  "surplus-value": {
    "en": {
      "en": "Surplus value",
      "short": "The new value workers create beyond the value of their labour power. The owner of capital keeps it.",
      "more": "Written s in English and m in Vietnamese textbooks (from German Mehrwert)."
    },
    "vi": {
      "en": "Surplus value",
      "vi": "Giá trị thặng dư",
      "short": "Phần giá trị mới do người lao động tạo ra ngoài giá trị sức lao động của họ. Chủ tư bản giữ phần này.",
      "more": "Giáo trình Việt Nam ký hiệu m (từ tiếng Đức Mehrwert); sách tiếng Anh ký hiệu s."
    }
  },
  "rate-of-surplus-value": {
    "en": {
      "en": "Rate of surplus value",
      "short": "Surplus value divided by variable capital. It shows how the working day is split.",
      "more": "English: s′ = s/v. Vietnamese textbooks: m′ = m/v."
    },
    "vi": {
      "en": "Rate of surplus value",
      "vi": "Tỷ suất giá trị thặng dư",
      "short": "Giá trị thặng dư chia cho tư bản khả biến. Nó cho biết ngày làm việc được chia thế nào.",
      "more": "Giáo trình Việt Nam: m′ = m/v. Sách tiếng Anh: s′ = s/v."
    }
  },
  "absolute-surplus-value": {
    "en": {
      "en": "Absolute surplus value",
      "short": "More surplus value from a longer working day, while necessary labour time stays the same."
    },
    "vi": {
      "en": "Absolute surplus value",
      "vi": "Giá trị thặng dư tuyệt đối",
      "short": "Giá trị thặng dư thu thêm nhờ kéo dài ngày làm việc, trong khi thời gian lao động tất yếu không đổi."
    }
  },
  "relative-surplus-value": {
    "en": {
      "en": "Relative surplus value",
      "short": "More surplus value from shortening necessary labour time, because the goods workers live on become cheaper to make."
    },
    "vi": {
      "en": "Relative surplus value",
      "vi": "Giá trị thặng dư tương đối",
      "short": "Giá trị thặng dư thu thêm nhờ rút ngắn thời gian lao động tất yếu, vì đồ sinh hoạt của người lao động làm ra rẻ hơn."
    }
  },
  "extra-surplus-value": {
    "en": {
      "en": "Extra surplus value",
      "short": "The extra gain of a firm whose costs are below the social average, until others catch up."
    },
    "vi": {
      "en": "Extra surplus value",
      "vi": "Giá trị thặng dư siêu ngạch",
      "short": "Khoản lời thêm của doanh nghiệp có chi phí thấp hơn mức trung bình xã hội, cho tới khi các doanh nghiệp khác đuổi kịp."
    }
  },
  "exploitation": {
    "en": {
      "en": "Exploitation",
      "short": "In Marx, taking surplus labour without paying for it, even when the full wage is paid."
    },
    "vi": {
      "en": "Exploitation",
      "vi": "Bóc lột",
      "short": "Ở Marx, là chiếm lao động thặng dư mà không trả công, kể cả khi tiền công được trả đủ."
    }
  },
  "accumulation-of-capital": {
    "en": {
      "en": "Accumulation of capital",
      "short": "Turning surplus value into additional capital instead of spending it."
    },
    "vi": {
      "en": "Accumulation of capital",
      "vi": "Tích luỹ tư bản",
      "short": "Biến giá trị thặng dư thành tư bản tăng thêm thay vì tiêu dùng hết."
    }
  },
  "concentration-of-capital": {
    "en": {
      "en": "Concentration of capital",
      "short": "One capital growing out of its own surplus value."
    },
    "vi": {
      "en": "Concentration of capital",
      "vi": "Tích tụ tư bản",
      "short": "Một tư bản lớn lên nhờ giá trị thặng dư của chính nó."
    }
  },
  "centralisation-of-capital": {
    "en": {
      "en": "Centralisation of capital",
      "short": "Existing capitals merging or absorbing one another."
    },
    "vi": {
      "en": "Centralisation of capital",
      "vi": "Tập trung tư bản",
      "short": "Các tư bản có sẵn sáp nhập hoặc thôn tính nhau."
    }
  },
  "primitive-accumulation": {
    "en": {
      "en": "Primitive accumulation",
      "short": "The historical process that separated producers from their means of production and gathered the first capital."
    },
    "vi": {
      "en": "Primitive accumulation",
      "vi": "Tích luỹ nguyên thuỷ",
      "short": "Quá trình lịch sử tách người sản xuất khỏi tư liệu sản xuất và gom góp số tư bản đầu tiên."
    }
  },
  "reserve-army-of-labour": {
    "en": {
      "en": "Reserve army of labour",
      "short": "Unemployed and underemployed workers whom firms can hire when they need them."
    },
    "vi": {
      "en": "Reserve army of labour",
      "vi": "Đội quân lao động dự bị",
      "short": "Những người thất nghiệp, thiếu việc mà doanh nghiệp có thể thuê khi cần."
    }
  },
  "turnover-of-capital": {
    "en": {
      "en": "Turnover of capital",
      "short": "The circuit of capital repeated again and again, seen by how long each round takes."
    },
    "vi": {
      "en": "Turnover of capital",
      "vi": "Chu chuyển của tư bản",
      "short": "Tuần hoàn của tư bản lặp đi lặp lại, xét theo thời gian của mỗi vòng."
    }
  },
  "circuit-of-capital": {
    "en": {
      "en": "Circuit of capital",
      "short": "The path of capital through money, productive and commodity forms and back to money."
    },
    "vi": {
      "en": "Circuit of capital",
      "vi": "Tuần hoàn của tư bản",
      "short": "Đường đi của tư bản qua các hình thái tiền tệ, sản xuất, hàng hoá rồi trở lại tiền."
    }
  },
  "fixed-capital": {
    "en": {
      "en": "Fixed capital",
      "short": "Capital in machines and buildings, which passes on its value bit by bit over several rounds."
    },
    "vi": {
      "en": "Fixed capital",
      "vi": "Tư bản cố định",
      "short": "Tư bản nằm ở máy móc, nhà xưởng, chuyển giá trị từng phần qua nhiều vòng."
    }
  },
  "circulating-capital": {
    "en": {
      "en": "Circulating capital",
      "short": "Capital in materials and wages, used up and recovered in a single round."
    },
    "vi": {
      "en": "Circulating capital",
      "vi": "Tư bản lưu động",
      "short": "Tư bản nằm ở nguyên liệu, tiền công, dùng hết và thu về trong một vòng."
    }
  },
  "organic-composition-of-capital": {
    "en": {
      "en": "Organic composition of capital",
      "short": "The ratio of constant to variable capital, c/v, as set by the technique in use."
    },
    "vi": {
      "en": "Organic composition of capital",
      "vi": "Cấu tạo hữu cơ của tư bản",
      "short": "Tỷ lệ giữa tư bản bất biến và tư bản khả biến, c/v, do trình độ kỹ thuật quyết định."
    }
  },
  "rate-of-profit": {
    "en": {
      "en": "Rate of profit",
      "short": "Surplus value divided by all the capital laid out.",
      "more": "English: p′ = s/(c + v). Vietnamese textbooks: p′ = m/(c + v)."
    },
    "vi": {
      "en": "Rate of profit",
      "vi": "Tỷ suất lợi nhuận",
      "short": "Giá trị thặng dư chia cho toàn bộ tư bản bỏ ra.",
      "more": "Giáo trình Việt Nam: p′ = m/(c + v). Sách tiếng Anh: p′ = s/(c + v)."
    }
  }
});
