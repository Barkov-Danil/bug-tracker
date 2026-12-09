package com.bugtracker.bug_tracker_api;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

// проекты с не налл временем закрытия отображаются в архиве
// сейчас отключен FlyWay(миграции)
// сейчас отключен Spring Security (файл config/SecurityConfig)
// убрать способы загрузки с диаграмм
// добавить refresh токен
// добавить создание уведомлений к событиям о дедлайнах
// добавить выход из проекта
// добавить закрытие проекта
@SpringBootApplication
public class BugTrackerApiApplication {

	public static void main(String[] args) {
		SpringApplication.run(BugTrackerApiApplication.class, args);
	}

}
